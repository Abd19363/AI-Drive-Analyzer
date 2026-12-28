import os
import datetime
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
import google.oauth2.credentials
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.config import settings
from app.models import User, GoogleAccount, QueryAnswerCache
from app.services.drive_service import clear_file_catalog_cache

os.environ["OAUTHLIB_INSECURE_TRANSPORT"] = "1"
os.environ["OAUTHLIB_RELAX_TOKEN_SCOPE"] = "1"

LOGIN_SCOPES = [
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
]


def get_google_flow(state: str = None, scopes=None):
    client_config = {
        "web": {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [settings.GOOGLE_REDIRECT_URI]
        }
    }
    
    flow = Flow.from_client_config(
        client_config,
        scopes=scopes or settings.GOOGLE_SCOPES,
        redirect_uri=settings.GOOGLE_REDIRECT_URI,
        autogenerate_code_verifier=False,
        state=state
    )
    return flow


def generate_google_login_url():
    flow = get_google_flow(state="portal_login", scopes=LOGIN_SCOPES)
    auth_url, flow_state = flow.authorization_url(
        prompt="select_account",
        state="portal_login",
    )
    return auth_url, flow_state


async def handle_google_login_callback(code: str, db: AsyncSession) -> User:
    flow = get_google_flow(state="portal_login", scopes=LOGIN_SCOPES)
    flow.fetch_token(code=code)
    credentials = flow.credentials

    user_info_service = build("oauth2", "v2", credentials=credentials)
    user_info = user_info_service.userinfo().get().execute()

    email = (user_info.get("email") or "").strip().lower()
    verified_email = user_info.get("verified_email", True)
    full_name = (user_info.get("name") or "").strip()

    if not email or not verified_email:
        raise ValueError("Could not verify Google account email.")

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalars().first()
    if not user:
        user = User(
            email=email,
            full_name=full_name or email.split("@")[0],
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    elif full_name and not user.full_name:
        user.full_name = full_name
        await db.commit()
        await db.refresh(user)

    return user

def generate_authorization_url(state: str = None):
    flow = get_google_flow(state=state)
    auth_url, flow_state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent select_account",
        state=state
    )
    return auth_url, flow_state

async def handle_oauth_callback(code: str, db: AsyncSession, state: str = None):
    flow = get_google_flow(state=state)
    flow.fetch_token(code=code)
    credentials = flow.credentials

    # Get user profile information from Google
    user_info_service = build("oauth2", "v2", credentials=credentials)
    user_info = user_info_service.userinfo().get().execute()

    email = user_info.get("email")
    google_id = user_info.get("id")

    if not email:
        raise ValueError("Could not retrieve email from Google Account.")

    # Link to authenticated user if state is a user_id
    target_user = None
    if state:
        try:
            import uuid as uuid_pkg
            uid = uuid_pkg.UUID(state)
            state_user_res = await db.execute(select(User).where(User.id == uid))
            target_user = state_user_res.scalars().first()
        except Exception:
            pass

    if not target_user:
        # Find or create User by email
        result = await db.execute(select(User).where(User.email == email))
        target_user = result.scalars().first()

    if not target_user:
        target_user = User(email=email)
        db.add(target_user)
        await db.flush()

    user = target_user

    # Find or update GoogleAccount for this user
    acc_result = await db.execute(
        select(GoogleAccount).where(GoogleAccount.user_id == user.id)
    )
    google_acc = acc_result.scalars().first()

    expires_at = None
    if credentials.expiry:
        expires_at = credentials.expiry

    if not google_acc:
        google_acc = GoogleAccount(
            user_id=user.id,
            google_user_id=google_id,
            email=email,
            access_token=credentials.token,
            refresh_token=credentials.refresh_token,
            token_uri=credentials.token_uri or "https://oauth2.googleapis.com/token",
            scopes=credentials.scopes or settings.GOOGLE_SCOPES,
            expires_at=expires_at
        )
        db.add(google_acc)
    else:
        switched_account = (
            (google_acc.google_user_id and google_acc.google_user_id != google_id)
            or (google_acc.email and google_acc.email.lower() != email.lower())
        )
        google_acc.google_user_id = google_id
        google_acc.email = email
        google_acc.access_token = credentials.token
        if credentials.refresh_token:
            google_acc.refresh_token = credentials.refresh_token
        if credentials.scopes:
            google_acc.scopes = list(credentials.scopes)
        google_acc.expires_at = expires_at
        if switched_account:
            await db.execute(
                delete(QueryAnswerCache).where(QueryAnswerCache.user_id == user.id)
            )

    await db.commit()
    await db.refresh(user)
    clear_file_catalog_cache(str(user.id))
    clear_file_catalog_cache(str(google_acc.id))
    return user
