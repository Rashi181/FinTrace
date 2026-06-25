# app/models/__init__.py
# -----------------------------------------------------------
# CONCEPT: SQLAlchemy ORM Models
#
# Each class = one database table.
# Each class attribute = one column.
#
# WHY ORM: instead of writing raw SQL like:
#   "INSERT INTO sessions (name) VALUES ('Q1 Report')"
# you write Python:
#   db.add(FinancialSession(name="Q1 Report"))
#
# SQLAlchemy translates it. Safer, easier to refactor.
#
# LEARN:
#   https://docs.sqlalchemy.org/en/20/orm/quickstart.html
#
# TABLE DESIGN DECISIONS (be ready to explain these):
# - FinancialSession: one upload = one session. Lets users
#   have multiple datasets without collision.
# - QueryLog: every single AI query stored forever. This is
#   the "auditable" part PhrasIQ cares about deeply.
# - version_hash: SHA256 of (session_id + question + timestamp)
#   Lets you prove a query happened at a specific point in time.
# -----------------------------------------------------------

import hashlib
import json
from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship

from app.db.database import Base


def _now():
    return datetime.now(timezone.utc)


class FinancialSession(Base):
    """
    Represents one uploaded dataset (one CSV upload).
    A user can have many sessions.
    """
    __tablename__ = "financial_sessions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)           # e.g. "Q1 2024 Revenue"
    raw_csv = Column(Text, nullable=False)               # full CSV stored as text
    created_at = Column(DateTime(timezone=True), default=_now)

    # One session → many queries
    queries = relationship("QueryLog", back_populates="session", cascade="all, delete")
    forecasts = relationship("ForecastResult", back_populates="session", cascade="all, delete")


class QueryLog(Base):
    """
    Every AI query ever made. The audit trail.
    Never update a row — only insert new ones.
    """
    __tablename__ = "query_logs"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("financial_sessions.id"), nullable=False)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    reasoning_steps = Column(Text, nullable=False)       # JSON array stored as text
    data_used = Column(Text, nullable=True)              # JSON: which rows/cols were referenced
    confidence = Column(Float, nullable=True)            # 0.0 to 1.0
    version_hash = Column(String(64), nullable=False, unique=True)
    created_at = Column(DateTime(timezone=True), default=_now)

    session = relationship("FinancialSession", back_populates="queries")

    @staticmethod
    def make_hash(session_id: int, question: str, timestamp: str) -> str:
        """
        Deterministic hash so you can prove this exact query
        happened at this exact time with this exact input.
        """
        raw = f"{session_id}:{question}:{timestamp}"
        return hashlib.sha256(raw.encode()).hexdigest()

    def reasoning_steps_list(self) -> list:
        return json.loads(self.reasoning_steps)


class ForecastResult(Base):
    """
    Stores the output of linear regression forecasting runs.
    Versioned so you can compare forecasts over time.
    """
    __tablename__ = "forecast_results"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("financial_sessions.id"), nullable=False)
    target_column = Column(String(100), nullable=False)  # e.g. "revenue"
    periods_ahead = Column(Integer, default=4)
    forecast_values = Column(Text, nullable=False)       # JSON array
    model_r2_score = Column(Float, nullable=True)        # how good the fit is
    created_at = Column(DateTime(timezone=True), default=_now)

    session = relationship("FinancialSession", back_populates="forecasts")
