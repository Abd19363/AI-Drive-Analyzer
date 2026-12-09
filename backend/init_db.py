
import asyncio
import asyncpg
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
from app.config import settings


async def init_db():
    database_url = settings.DATABASE_URL.replace(
        "postgresql+asyncpg://", "postgresql://", 1
    )

    # Remove SQLAlchemy/Neon SSL parameters that asyncpg
    # may incorrectly interpret as connection arguments.
    parsed = urlsplit(database_url)
    query_params = [
        (key, value)
        for key, value in parse_qsl(parsed.query, keep_blank_values=True)
        if key not in ("sslmode", "channel_binding", "ssl")
    ]

    database_url = urlunsplit((
        parsed.scheme,
        parsed.netloc,
        parsed.path,
        urlencode(query_params),
        parsed.fragment
    ))

    conn = await asyncpg.connect(
        database_url,
        ssl="require"
    )

    try:
        with open("schema.sql", "r", encoding="utf-8") as f:
            schema_sql = f.read()

        print("Executing schema.sql...")

        await conn.execute(schema_sql)
        print("Schema executed successfully!")

        rows = await conn.fetch(
            """
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public';
            """
        )

        tables = [r["table_name"] for r in rows]
        print(f"Tables in Neon database: {tables}")

    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(init_db())
