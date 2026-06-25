# app/db/database.py
# -----------------------------------------------------------
# CONCEPT: SQLAlchemy engine + session factory
#
# WHY THIS PATTERN EXISTS:
# - engine = the actual connection to PostgreSQL
# - SessionLocal = a factory that creates DB sessions
# - get_db() = a FastAPI dependency that opens a session per
#   request and closes it automatically (even on errors)
#
# LEARN: https://docs.sqlalchemy.org/en/20/tutorial/
# KEY IDEA: never share a session across requests — always
# open one, use it, close it. get_db() handles this for you.
# -----------------------------------------------------------

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.config import settings

engine = create_engine(settings.DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    """
    FastAPI dependency. Yields a DB session and guarantees cleanup.
    Usage in a router:
        def my_endpoint(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
