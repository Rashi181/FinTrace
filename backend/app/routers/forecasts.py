# app/routers/forecasts.py

import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models import FinancialSession, ForecastResult as ForecastModel
from app.services.forecast_service import run_forecast

router = APIRouter(prefix="/forecasts", tags=["forecasts"])


class ForecastRequest(BaseModel):
    target_column: str
    periods_ahead: int = 4


class ForecastResponse(BaseModel):
    id: int
    target_column: str
    historical_values: list[float]
    forecast_values: list[float]
    periods_ahead: int
    r2_score: float
    trend_direction: str
    trend_slope: float
    created_at: datetime

    class Config:
        from_attributes = True


@router.post("/{session_id}", response_model=ForecastResponse)
def create_forecast(
    session_id: int,
    body: ForecastRequest,
    db: Session = Depends(get_db),
):
    """
    Run linear regression on a column and project it forward.
    Saves to DB so you can compare forecasts over time.
    """
    session = db.get(FinancialSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    try:
        result = run_forecast(session.raw_csv, body.target_column, body.periods_ahead)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    record = ForecastModel(
        session_id=session_id,
        target_column=result.target_column,
        periods_ahead=result.periods_ahead,
        forecast_values=json.dumps(result.forecast_values),
        model_r2_score=result.r2_score,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return ForecastResponse(
        id=record.id,
        target_column=result.target_column,
        historical_values=result.historical_values,
        forecast_values=result.forecast_values,
        periods_ahead=result.periods_ahead,
        r2_score=result.r2_score,
        trend_direction=result.trend_direction,
        trend_slope=result.trend_slope,
        created_at=record.created_at,
    )


@router.get("/{session_id}", response_model=list[ForecastResponse])
def list_forecasts(session_id: int, db: Session = Depends(get_db)):
    """Return all past forecasts for a session (the version history)."""
    session = db.get(FinancialSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    from app.services.forecast_service import run_forecast as _run
    records = (
        db.query(ForecastModel)
        .filter(ForecastModel.session_id == session_id)
        .order_by(ForecastModel.created_at.desc())
        .all()
    )

    result = []
    for r in records:
        # Re-derive historical values for the response
        try:
            fresh = _run(session.raw_csv, r.target_column, r.periods_ahead)
            historical = fresh.historical_values
            direction = fresh.trend_direction
            slope = fresh.trend_slope
        except Exception:
            historical = []
            direction = "unknown"
            slope = 0.0

        result.append(ForecastResponse(
            id=r.id,
            target_column=r.target_column,
            historical_values=historical,
            forecast_values=json.loads(r.forecast_values),
            periods_ahead=r.periods_ahead,
            r2_score=r.model_r2_score or 0.0,
            trend_direction=direction,
            trend_slope=slope,
            created_at=r.created_at,
        ))
    return result
