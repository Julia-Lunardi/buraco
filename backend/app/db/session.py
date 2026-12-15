import logging
from collections.abc import AsyncIterator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import settings
from app.db.url import prepare_asyncpg_url

logger = logging.getLogger(__name__)

# Register the Entra-token connect hook before the engine exists, so the first
# connection already authenticates with a token instead of a password.
if settings.db_use_managed_identity:
    from app.db.azure_auth import enable_managed_identity_auth

    enable_managed_identity_auth()

# A new connection gives up after this long and is tried once more. asyncpg's default is
# 60 s: on 13.12.2026 new connections hung for about 45 s while the network and the
# database were fine, and each stuck one held a move for a minute before failing it.
CONNECT_TIMEOUT_SECONDS = 5
CONNECT_ATTEMPTS = 2

_url, _connect_args = prepare_asyncpg_url(settings.database_url)
_connect_args = {"timeout": CONNECT_TIMEOUT_SECONDS, **_connect_args}

# A small pool: a move reuses an open connection instead of opening one (TCP, TLS and an
# Entra login each time, as with the NullPool this replaces). The Entra token is only
# checked when a connection opens, so a connection may outlive it; pool_recycle still
# replaces each connection after 30 minutes. pool_pre_ping drops one the server closed.
# At most 10 connections: the Postgres server is shared with Woddie and Salvie.
engine = create_async_engine(
    _url,
    connect_args=_connect_args,
    pool_size=3,
    max_overflow=7,
    pool_timeout=10,
    pool_recycle=1800,
    pool_pre_ping=True,
)


@event.listens_for(engine.sync_engine, "do_connect")
def _connect_with_retry(dialect, conn_rec, cargs, cparams):
    """Open the connection here, trying again once if it times out. Runs after the
    class-level Entra hook (azure_auth), so cparams already holds the token."""
    for attempt in range(1, CONNECT_ATTEMPTS + 1):
        try:
            return dialect.connect(*cargs, **cparams)
        except TimeoutError:
            if attempt == CONNECT_ATTEMPTS:
                raise
            logger.warning("database connect timed out after %ss, retrying", CONNECT_TIMEOUT_SECONDS)


SessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
