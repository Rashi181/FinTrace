# app/routers/sessions.py
# -----------------------------------------------------------
# CONCEPT: FastAPI Routers + File Uploads
#
# A Router is just a mini-app you attach to the main app.
# Keeps code organized — all session endpoints here.
#
# UploadFile: FastAPI's way of handling multipart/form-data
# (the encoding used when a browser sends a file).
#
# LEARN FastAPI basics: https://fastapi.tiangolo.com/tutorial/
# LEARN file uploads: https://fastapi.tiangolo.com/tutorial/request-files/
#
# PYDANTIC SCHEMAS (at bottom of file):
# These define the shape of JSON responses. FastAPI uses them
# to validate output AND auto-generate the /docs page.
# -----------------------------------------------------------

import io
from datetime import datetime

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models import FinancialSession

router = APIRouter(prefix="/sessions", tags=["sessions"])


# ── Pydantic response schemas ──────────────────────────────

class SessionResponse(BaseModel):
    id: int
    name: str
    created_at: datetime
    row_count: int
    columns: list[str]

    class Config:
        from_attributes = True  # allows reading from ORM objects


class SessionDetail(SessionResponse):
    preview: list[dict]         # first 5 rows as list of dicts


# ── Endpoints ─────────────────────────────────────────────

@router.post("/upload", response_model=SessionResponse)
async def upload_csv(
    file: UploadFile = File(...),
    name: str = "Untitled Dataset",
    db: Session = Depends(get_db),
):
    """
    Upload a CSV file. Stores it in the DB as a new session.

    WHAT HAPPENS:
    1. Read raw bytes from the uploaded file
    2. Parse with pandas to validate it's a real CSV
    3. Store raw CSV text in PostgreSQL
    4. Return metadata (columns, row count)

    WHY STORE RAW CSV: so we can re-parse it any time without
    losing the original. Never throw away source data.
    """
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    contents = await file.read()

    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not parse CSV: {e}")

    if df.empty:
        raise HTTPException(status_code=400, detail="CSV is empty.")

    session = FinancialSession(
        name=name,
        raw_csv=contents.decode("utf-8"),
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    return SessionResponse(
        id=session.id,
        name=session.name,
        created_at=session.created_at,
        row_count=len(df),
        columns=df.columns.tolist(),
    )


@router.get("/", response_model=list[SessionResponse])
def list_sessions(db: Session = Depends(get_db)):
    """Return all sessions, newest first."""
    sessions = db.query(FinancialSession).order_by(FinancialSession.created_at.desc()).all()
    result = []
    for s in sessions:
        df = pd.read_csv(io.StringIO(s.raw_csv))
        result.append(SessionResponse(
            id=s.id,
            name=s.name,
            created_at=s.created_at,
            row_count=len(df),
            columns=df.columns.tolist(),
        ))
    return result


@router.get("/{session_id}", response_model=SessionDetail)
def get_session(session_id: int, db: Session = Depends(get_db)):
    """Return session details + first 5 rows as preview."""
    session = db.get(FinancialSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    df = pd.read_csv(io.StringIO(session.raw_csv))

    return SessionDetail(
        id=session.id,
        name=session.name,
        created_at=session.created_at,
        row_count=len(df),
        columns=df.columns.tolist(),
        preview=df.head(5).to_dict(orient="records"),
    )


@router.delete("/{session_id}")
def delete_session(session_id: int, db: Session = Depends(get_db)):
    session = db.get(FinancialSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    db.delete(session)
    db.commit()
    return {"deleted": session_id}
