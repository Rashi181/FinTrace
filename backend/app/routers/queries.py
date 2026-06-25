# app/routers/queries.py
# -----------------------------------------------------------
# CONCEPT: Putting it all together — DB + AI + Audit Log
#
# This router handles the core product feature:
# user asks a question → AI answers → everything gets logged
#
# AUDIT LOG PATTERN (critical for PhrasIQ interviews):
# Every query is stored with a version_hash. This means:
# - You can prove this question was asked at this time
# - You can replay any historical query
# - You can diff two answers to the same question over time
# - Nothing is ever deleted or overwritten (append-only log)
#
# INTERVIEW QUESTION YOU WILL GET:
# "What happens if the same question is asked twice?"
# Answer: two separate QueryLog rows with different hashes
# (because timestamps differ). That's intentional — it's a
# complete history, not a cache.
# -----------------------------------------------------------

import io
import json
from datetime import datetime, timezone

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models import FinancialSession, QueryLog
from app.services.ai_service import query_financial_data

router = APIRouter(prefix="/queries", tags=["queries"])


# ── Schemas ───────────────────────────────────────────────

class QueryRequest(BaseModel):
    question: str


class ReasoningStep(BaseModel):
    step_number: int
    text: str


class QueryResponse(BaseModel):
    id: int
    question: str
    answer: str
    reasoning_steps: list[ReasoningStep]
    data_used: list[str]
    confidence: float
    version_hash: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Endpoints ─────────────────────────────────────────────

@router.post("/{session_id}", response_model=QueryResponse)
def ask_question(
    session_id: int,
    body: QueryRequest,
    db: Session = Depends(get_db),
):
    """
    Ask an AI question about a financial dataset.

    FLOW:
    1. Load session + its CSV from DB
    2. Send CSV + question to Claude
    3. Parse structured response
    4. Save to query_logs (the audit trail)
    5. Return the result
    """
    session = db.get(FinancialSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    if not body.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    # Truncate CSV if very large — LLMs have context limits
    # In production you'd summarize or sample instead
    csv_preview = _truncate_csv(session.raw_csv, max_rows=100)

    # Call the AI
    result = query_financial_data(body.question, csv_preview)

    # Build version hash for this specific query
    now = datetime.now(timezone.utc)
    version_hash = QueryLog.make_hash(session_id, body.question, now.isoformat())

    # Save to audit log
    log_entry = QueryLog(
        session_id=session_id,
        question=body.question,
        answer=result.answer,
        reasoning_steps=json.dumps(result.reasoning_steps),
        data_used=json.dumps(result.data_used),
        confidence=result.confidence,
        version_hash=version_hash,
        created_at=now,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)

    # Shape reasoning steps for the response
    steps = [
        ReasoningStep(step_number=i + 1, text=step)
        for i, step in enumerate(result.reasoning_steps)
    ]

    return QueryResponse(
        id=log_entry.id,
        question=log_entry.question,
        answer=log_entry.answer,
        reasoning_steps=steps,
        data_used=result.data_used,
        confidence=log_entry.confidence,
        version_hash=log_entry.version_hash,
        created_at=log_entry.created_at,
    )


@router.get("/{session_id}/history", response_model=list[QueryResponse])
def get_query_history(session_id: int, db: Session = Depends(get_db)):
    """
    Return all past queries for a session, newest first.
    This is the audit trail — every question ever asked.
    """
    session = db.get(FinancialSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    logs = (
        db.query(QueryLog)
        .filter(QueryLog.session_id == session_id)
        .order_by(QueryLog.created_at.desc())
        .all()
    )

    result = []
    for log in logs:
        steps = [
            ReasoningStep(step_number=i + 1, text=s)
            for i, s in enumerate(log.reasoning_steps_list())
        ]
        result.append(QueryResponse(
            id=log.id,
            question=log.question,
            answer=log.answer,
            reasoning_steps=steps,
            data_used=json.loads(log.data_used or "[]"),
            confidence=log.confidence or 0.0,
            version_hash=log.version_hash,
            created_at=log.created_at,
        ))
    return result


@router.get("/compare/{hash_a}/{hash_b}")
def compare_queries(hash_a: str, hash_b: str, db: Session = Depends(get_db)):
    """
    DAY 4 FEATURE: Compare two query results side by side.
    Useful for "did the AI give the same answer before and after
    I added more data?"
    """
    query_a = db.query(QueryLog).filter(QueryLog.version_hash == hash_a).first()
    query_b = db.query(QueryLog).filter(QueryLog.version_hash == hash_b).first()

    if not query_a or not query_b:
        raise HTTPException(status_code=404, detail="One or both query hashes not found.")

    return {
        "query_a": {
            "question": query_a.question,
            "answer": query_a.answer,
            "confidence": query_a.confidence,
            "created_at": query_a.created_at,
        },
        "query_b": {
            "question": query_b.question,
            "answer": query_b.answer,
            "confidence": query_b.confidence,
            "created_at": query_b.created_at,
        },
        "same_question": query_a.question == query_b.question,
        "confidence_delta": (query_b.confidence or 0) - (query_a.confidence or 0),
    }


# ── Helpers ───────────────────────────────────────────────

def _truncate_csv(csv_text: str, max_rows: int) -> str:
    """
    Keep only the first max_rows data rows to fit in LLM context.
    Always keeps the header row.
    """
    lines = csv_text.strip().split("\n")
    if len(lines) <= max_rows + 1:
        return csv_text
    return "\n".join(lines[: max_rows + 1])
