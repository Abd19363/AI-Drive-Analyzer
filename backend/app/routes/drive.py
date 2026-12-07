import asyncio
import logging
from datetime import datetime, timezone
from typing import Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.db import get_db
from app.config import settings
from app.models import User, GoogleAccount, DriveFile
from app.services.drive_service import (
    active_account_file_filter,
    clear_file_catalog_cache,
    get_folder_children,
    is_active_account_file,
    list_files_cached,
)
from app.services.guardrail_service import screen_metadata

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/drive", tags=["drive"])


def _parse_size_bytes(value: Any) -> int:
    """Safely coerce Google Drive / Picker file size values into an integer."""
    if value is None or value == "":
        return 0
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return 0


class PickedFileItem(BaseModel):
    id: str
    name: str
    mime_type: Optional[str] = None
    mimeType: Optional[str] = None
    size: Optional[Any] = None
    size_bytes: Optional[Any] = None
    sizeBytes: Optional[Any] = None
    web_view_link: Optional[str] = None
    url: Optional[str] = None


class SelectFilesRequest(BaseModel):
    user_id: str
    files: List[PickedFileItem]


@router.get("/picker-config")
async def get_picker_config(
    user_id: str = Query(...),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns fresh OAuth access token and configuration for Google Picker API.
    Automatically refreshes expired access tokens.
    """
    acc_res = await db.execute(select(GoogleAccount).where(GoogleAccount.user_id == user_id))
    google_acc = acc_res.scalars().first()
    if not google_acc:
        raise HTTPException(status_code=404, detail="Google Drive account is not connected.")

    # Refresh token if needed
    try:
        from google.oauth2.credentials import Credentials
        import google.auth.transport.requests

        credentials = Credentials(
            token=google_acc.access_token,
            refresh_token=google_acc.refresh_token,
            token_uri=google_acc.token_uri or "https://oauth2.googleapis.com/token",
            client_id=settings.GOOGLE_CLIENT_ID,
            client_secret=settings.GOOGLE_CLIENT_SECRET,
            scopes=settings.GOOGLE_SCOPES,
        )

        now = datetime.now(timezone.utc)
        is_expired = False
        if google_acc.expires_at:
            exp = google_acc.expires_at
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if now >= exp:
                is_expired = True

        if is_expired or not google_acc.access_token:
            request = google.auth.transport.requests.Request()
            credentials.refresh(request)
            google_acc.access_token = credentials.token
            if credentials.expiry:
                google_acc.expires_at = credentials.expiry
            await db.commit()
    except Exception as exc:
        logger.warning("[PICKER TOKEN REFRESH WARN] %s", exc)

    app_id = settings.google_project_number
    api_key = (settings.GOOGLE_PICKER_API_KEY or "").strip()

    return {
        "access_token": google_acc.access_token,
        "client_id": settings.GOOGLE_CLIENT_ID,
        "app_id": app_id,
        "developer_key": api_key,
        "scopes": ["https://www.googleapis.com/auth/drive.file"],
    }


@router.post("/select-files")
async def select_files_from_picker(
    payload: SelectFilesRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Saves files selected by the user via Google Picker into the database DriveFile table,
    clears catalog cache, and runs metadata guardrail screening.
    """
    user_id = payload.user_id
    acc_res = await db.execute(select(GoogleAccount).where(GoogleAccount.user_id == user_id))
    google_acc = acc_res.scalars().first()
    if not google_acc:
        raise HTTPException(status_code=404, detail="Google Drive account is not connected.")

    added_count = 0
    file_ids = [f.id for f in payload.files]

    existing_res = await db.execute(
        select(DriveFile).where(
            DriveFile.user_id == user_id,
            active_account_file_filter(google_acc),
            DriveFile.file_id.in_(file_ids),
        )
    )
    existing_map = {df.file_id: df for df in existing_res.scalars().all()}

    # Claim any legacy pre-migration rows (no account metadata yet) if explicitly picked now
    missing_ids = [fid for fid in file_ids if fid not in existing_map]
    if missing_ids:
        legacy_res = await db.execute(
            select(DriveFile).where(
                DriveFile.user_id == user_id,
                DriveFile.google_user_id.is_(None),
                DriveFile.google_email.is_(None),
                DriveFile.file_id.in_(missing_ids),
            )
        )
        for legacy_df in legacy_res.scalars().all():
            legacy_df.google_user_id = google_acc.google_user_id
            legacy_df.google_email = google_acc.email
            existing_map[legacy_df.file_id] = legacy_df

    for item in payload.files:
        fid = item.id
        name = item.name or "Untitled"
        mime = item.mime_type or item.mimeType or "application/octet-stream"
        size = _parse_size_bytes(
            item.size if item.size is not None else (
                item.size_bytes if item.size_bytes is not None else item.sizeBytes
            )
        )
        link = item.web_view_link or item.url or ""

        meta_flagged, meta_reason, _ = screen_metadata(name)
        guardrail_status = "FLAGGED_CONFIDENTIAL" if meta_flagged else "UNCHECKED"
        confidentiality_reason = meta_reason if meta_flagged else None

        if fid in existing_map:
            df = existing_map[fid]
            df.name = name
            df.mime_type = mime
            df.size_bytes = size
            df.web_view_link = link
            df.google_user_id = google_acc.google_user_id
            df.google_email = google_acc.email
            if meta_flagged and df.guardrail_status != "FLAGGED_CONFIDENTIAL":
                df.guardrail_status = "FLAGGED_CONFIDENTIAL"
                df.confidentiality_reason = meta_reason
        else:
            df = DriveFile(
                user_id=user_id,
                google_user_id=google_acc.google_user_id,
                google_email=google_acc.email,
                file_id=fid,
                name=name,
                mime_type=mime,
                size_bytes=size,
                web_view_link=link,
                guardrail_status=guardrail_status,
                confidentiality_reason=confidentiality_reason,
                is_embedded=False
            )
            db.add(df)
            existing_map[fid] = df
            added_count += 1

        # If it's a folder, recursively import all reachable nested files & sub-folders
        if mime == "application/vnd.google-apps.folder":
            pending_folders = [(fid, name)]
            visited_folders = set()
            while pending_folders:
                cur_fid, cur_name = pending_folders.pop(0)
                if not cur_fid or cur_fid in visited_folders:
                    continue
                visited_folders.add(cur_fid)
                try:
                    children = await asyncio.to_thread(get_folder_children, google_acc, cur_fid)
                except Exception as exc:
                    logger.warning("[SELECT_FILES] Could not expand folder %s: %s", cur_name, exc)
                    continue

                for child in children:
                    cid = child.get("id")
                    if not cid:
                        continue
                    cname = child.get("name", "Untitled")
                    cmime = child.get("mimeType", "application/octet-stream")
                    csize = _parse_size_bytes(child.get("size"))
                    clink = child.get("webViewLink", "")
                    if cmime == "application/vnd.google-apps.folder" and cid not in visited_folders:
                        pending_folders.append((cid, cname))

                    if cid in existing_map:
                        continue
                    c_flagged, c_reason, _ = screen_metadata(cname)
                    c_status = "FLAGGED_CONFIDENTIAL" if c_flagged else "UNCHECKED"
                    c_conf = c_reason if c_flagged else None

                    c_df_res = await db.execute(
                        select(DriveFile).where(
                            DriveFile.user_id == user_id,
                            active_account_file_filter(google_acc),
                            DriveFile.file_id == cid,
                        )
                    )
                    c_existing = c_df_res.scalars().first()
                    if c_existing:
                        existing_map[cid] = c_existing
                    else:
                        c_df = DriveFile(
                            user_id=user_id,
                            google_user_id=google_acc.google_user_id,
                            google_email=google_acc.email,
                            file_id=cid,
                            name=cname,
                            mime_type=cmime,
                            size_bytes=csize,
                            web_view_link=clink,
                            guardrail_status=c_status,
                            confidentiality_reason=c_conf,
                            is_embedded=False
                        )
                        db.add(c_df)
                        existing_map[cid] = c_df
                        added_count += 1

    await db.commit()
    clear_file_catalog_cache(user_id)

    return {
        "success": True,
        "message": f"Successfully selected {len(payload.files)} file(s) from Google Drive.",
        "added": added_count,
        "total": len(payload.files)
    }


@router.get("/files")
async def get_user_drive_files(
    user_id: str = Query(...),
    refresh: bool = Query(False),
    db: AsyncSession = Depends(get_db)
):
    """
    Fetches the user's Google Drive files (supporting both Drive API list and Google Picker selections)
    and merges with guardrail/embedding status from DB.
    """
    # Fetch google credentials
    acc_res = await db.execute(select(GoogleAccount).where(GoogleAccount.user_id == user_id))
    google_acc = acc_res.scalars().first()
    if not google_acc:
        return {"files": [], "error": "NOT_CONNECTED", "message": "Google Drive is not connected."}

    # Fetch files from Drive (supports cache and forced refresh)
    drive_items = []
    try:
        drive_items = await asyncio.to_thread(
            list_files_cached, google_acc, page_size=100, force_refresh=refresh
        )
    except Exception as e:
        err_str = str(e)
        logger.warning("[DRIVE API ERROR] %s", err_str)
        if "insufficient" in err_str.lower() or "permission" in err_str.lower() or "403" in err_str:
            # Under drive.file scope, list might return 403 or empty if no files opened yet;
            # fall back gracefully to DB-stored picked files
            drive_items = []
        elif "disabled" in err_str.lower() or "not been used" in err_str.lower():
            return {
                "files": [],
                "error": "API_NOT_ENABLED",
                "message": "Google Drive API is not enabled in Google Cloud Console."
            }

    # Fetch cached DB records ONLY for the currently connected Google account
    all_db_res = await db.execute(
        select(DriveFile).where(
            DriveFile.user_id == user_id,
            active_account_file_filter(google_acc),
        )
    )
    all_db_files = all_db_res.scalars().all()
    db_files_map = {df.file_id: df for df in all_db_files}

    # Backfill legacy rows (where google_user_id & google_email are NULL) ONLY if Drive API
    # confirms they exist in the currently connected Google account
    live_drive_ids = [f.get("id") for f in (drive_items or []) if f.get("id") and f.get("id") not in db_files_map]
    if live_drive_ids:
        legacy_res = await db.execute(
            select(DriveFile).where(
                DriveFile.user_id == user_id,
                DriveFile.google_user_id.is_(None),
                DriveFile.google_email.is_(None),
                DriveFile.file_id.in_(live_drive_ids),
            )
        )
        legacy_updated = False
        for legacy_df in legacy_res.scalars().all():
            legacy_df.google_user_id = google_acc.google_user_id
            legacy_df.google_email = google_acc.email
            db_files_map[legacy_df.file_id] = legacy_df
            all_db_files.append(legacy_df)
            legacy_updated = True
        if legacy_updated:
            await db.commit()

    # Merge status
    enriched_files = []
    seen_fids = set()

    for f in (drive_items or []):
        fid = f.get("id")
        if not fid or fid in seen_fids:
            continue
        seen_fids.add(fid)
        fname = f.get("name", "")
        cached = db_files_map.get(fid)

        meta_flagged, meta_reason, meta_type = screen_metadata(fname)
        guardrail_status = cached.guardrail_status if cached else "UNCHECKED"
        confidentiality_reason = cached.confidentiality_reason if cached else None

        if meta_flagged and guardrail_status != "FLAGGED_CONFIDENTIAL":
            guardrail_status = "FLAGGED_CONFIDENTIAL"
            confidentiality_reason = meta_reason

        enriched_files.append({
            "id": fid,
            "name": fname,
            "mime_type": f.get("mimeType"),
            "size": f.get("size"),
            "web_view_link": f.get("webViewLink"),
            "modified_time": f.get("modifiedTime"),
            "guardrail_status": guardrail_status,
            "confidentiality_reason": confidentiality_reason,
            "is_embedded": cached.is_embedded if cached else False,
            "last_scanned_at": cached.last_scanned_at if cached else None,
            "parent_id": f.get("parent_id"),
            "folder_name": f.get("folder_name"),
            "is_folder": f.get("mimeType") == "application/vnd.google-apps.folder" or f.get("is_folder") is True,
            "google_email": google_acc.email,
            "google_user_id": google_acc.google_user_id,
        })

    # Include files previously selected via Google Picker for THIS connected Google account
    for df in all_db_files:
        if df.file_id in seen_fids:
            continue
        seen_fids.add(df.file_id)
        meta_flagged, meta_reason, _ = screen_metadata(df.name)
        g_status = df.guardrail_status or "UNCHECKED"
        conf_reason = df.confidentiality_reason
        if meta_flagged and g_status != "FLAGGED_CONFIDENTIAL":
            g_status = "FLAGGED_CONFIDENTIAL"
            conf_reason = meta_reason

        enriched_files.append({
            "id": df.file_id,
            "name": df.name,
            "mime_type": df.mime_type,
            "size": df.size_bytes,
            "web_view_link": df.web_view_link,
            "modified_time": df.source_modified_time or (df.created_at.isoformat() if df.created_at else None),
            "guardrail_status": g_status,
            "confidentiality_reason": conf_reason,
            "is_embedded": df.is_embedded or False,
            "last_scanned_at": df.last_scanned_at,
            "parent_id": None,
            "folder_name": None,
            "is_folder": df.mime_type == "application/vnd.google-apps.folder",
            "google_email": df.google_email or google_acc.email,
            "google_user_id": df.google_user_id or google_acc.google_user_id,
        })

    return {"files": enriched_files, "google_email": google_acc.email}


@router.get("/history")
async def get_drive_file_history(
    user_id: str = Query(...),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns files saved from previously connected Google accounts (excluding the
    currently active connected Google account), tagged with each file's account email.
    """
    acc_res = await db.execute(select(GoogleAccount).where(GoogleAccount.user_id == user_id))
    google_acc = acc_res.scalars().first()

    all_db_res = await db.execute(
        select(DriveFile)
        .where(DriveFile.user_id == user_id)
        .order_by(DriveFile.created_at.desc())
    )
    all_db_files = all_db_res.scalars().all()

    history_files = []
    previous_accounts = set()

    for df in all_db_files:
        if is_active_account_file(df, google_acc):
            continue
        account_email = df.google_email or "Previously connected account"
        previous_accounts.add(account_email)
        meta_flagged, meta_reason, _ = screen_metadata(df.name)
        g_status = df.guardrail_status or "UNCHECKED"
        conf_reason = df.confidentiality_reason
        if meta_flagged and g_status != "FLAGGED_CONFIDENTIAL":
            g_status = "FLAGGED_CONFIDENTIAL"
            conf_reason = meta_reason

        history_files.append({
            "id": df.file_id,
            "db_id": str(df.id),
            "name": df.name,
            "mime_type": df.mime_type,
            "size": df.size_bytes,
            "web_view_link": df.web_view_link,
            "modified_time": df.source_modified_time or (df.created_at.isoformat() if df.created_at else None),
            "created_at": df.created_at.isoformat() if df.created_at else None,
            "guardrail_status": g_status,
            "confidentiality_reason": conf_reason,
            "is_embedded": df.is_embedded or False,
            "last_scanned_at": df.last_scanned_at,
            "is_folder": df.mime_type == "application/vnd.google-apps.folder",
            "google_email": account_email,
            "google_user_id": df.google_user_id,
        })

    return {
        "files": history_files,
        "accounts": sorted(previous_accounts),
        "current_google_email": google_acc.email if google_acc else None,
    }


@router.get("/folder-children")
async def get_folder_children_route(
    user_id: str = Query(...),
    folder_id: str = Query(...),
    db: AsyncSession = Depends(get_db)
):
    """
    Fetches direct children (files and sub-folders) for a given folder on demand.
    """
    acc_res = await db.execute(select(GoogleAccount).where(GoogleAccount.user_id == user_id))
    google_acc = acc_res.scalars().first()
    if not google_acc:
        return {"files": [], "error": "NOT_CONNECTED"}

    try:
        children = await asyncio.to_thread(get_folder_children, google_acc, folder_id)
        file_ids = [c.get("id") for c in children]
        db_res = await db.execute(
            select(DriveFile).where(
                DriveFile.user_id == user_id,
                active_account_file_filter(google_acc),
                DriveFile.file_id.in_(file_ids),
            )
        )
        db_files_map = {df.file_id: df for df in db_res.scalars().all()}

        enriched = []
        for c in children:
            fid = c.get("id")
            fname = c.get("name", "")
            cached = db_files_map.get(fid)
            meta_flagged, meta_reason, _ = screen_metadata(fname)
            guardrail_status = cached.guardrail_status if cached else "UNCHECKED"
            confidentiality_reason = cached.confidentiality_reason if cached else None

            if meta_flagged and guardrail_status != "FLAGGED_CONFIDENTIAL":
                guardrail_status = "FLAGGED_CONFIDENTIAL"
                confidentiality_reason = meta_reason

            enriched.append({
                "id": fid,
                "name": fname,
                "mime_type": c.get("mimeType"),
                "size": c.get("size"),
                "web_view_link": c.get("webViewLink"),
                "modified_time": c.get("modifiedTime"),
                "guardrail_status": guardrail_status,
                "confidentiality_reason": confidentiality_reason,
                "is_embedded": cached.is_embedded if cached else False,
                "last_scanned_at": cached.last_scanned_at if cached else None,
                "parent_id": folder_id,
                "is_folder": c.get("mimeType") == "application/vnd.google-apps.folder" or c.get("is_folder") is True,
                "google_email": google_acc.email,
            })

        return {"files": enriched}
    except Exception as e:
        return {"files": [], "error": str(e)}
