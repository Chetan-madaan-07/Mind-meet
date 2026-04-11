from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.config import get_settings
from app.models import Base

settings = get_settings()

engine = create_engine(settings.database_url_sync, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def migrate_schema() -> None:
    """Add columns / tables on existing DBs (PostgreSQL)."""
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(32) NOT NULL DEFAULT 'employee';
                """
            )
        )
        conn.execute(
            text(
                """
                ALTER TABLE users ADD COLUMN IF NOT EXISTS manager_id UUID REFERENCES users(id);
                """
            )
        )


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    migrate_schema()
