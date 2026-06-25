# app/db/init_db.py
# Run once: python -m app.db.init_db
# Creates all tables defined in models.

from app.db.database import engine, Base
import app.models  # noqa: F401 — imports trigger model registration


def init():
    print("Creating tables...")
    Base.metadata.create_all(bind=engine)
    print("Done.")


if __name__ == "__main__":
    init()
