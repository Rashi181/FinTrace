# app/services/forecast_service.py
# -----------------------------------------------------------
# CONCEPT: Linear Regression for Time Series Forecasting
#
# Linear regression finds the best-fit line through data points.
# For financial forecasting: if revenue has been going up by
# ~$10k/quarter, it will probably keep going up by ~$10k/quarter.
#
# MATH (simple version):
#   y = mx + b
#   y = predicted value (e.g. revenue)
#   x = time period (1, 2, 3, 4...)
#   m = slope (how much y changes per period)
#   b = intercept (starting value)
#
# sklearn does the math. Your job is to understand WHY:
#
# LEARN:
#   https://scikit-learn.org/stable/modules/linear_model.html
#   (read the first section, "Ordinary Least Squares")
#
# R² SCORE:
#   How well the line fits. 1.0 = perfect fit. 0.0 = random.
#   < 0.5 means the forecast is unreliable — tell the user that.
#
# INTERVIEW QUESTION YOU WILL GET:
#   "Why linear regression and not something fancier?"
#   Good answer: "It's interpretable, fast, and works well for
#   short-range forecasting on monotonic trends. For seasonal
#   data I'd use ARIMA or Prophet. For sparse data, even
#   linear regression will overfit."
# -----------------------------------------------------------

import io
import json
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score


@dataclass
class ForecastResult:
    target_column: str
    historical_values: list[float]
    forecast_values: list[float]
    periods_ahead: int
    r2_score: float
    trend_direction: str        # "up", "down", "flat"
    trend_slope: float          # change per period


def run_forecast(csv_text: str, target_column: str, periods_ahead: int = 4) -> ForecastResult:
    """
    Run linear regression on a numeric column and project forward.

    Args:
        csv_text: raw CSV as string
        target_column: which numeric column to forecast
        periods_ahead: how many future periods to predict

    Returns:
        ForecastResult with historical + projected values
    """
    df = pd.read_csv(io.StringIO(csv_text))

    if target_column not in df.columns:
        raise ValueError(f"Column '{target_column}' not found. Available: {df.columns.tolist()}")

    series = pd.to_numeric(df[target_column], errors="coerce").dropna()

    if len(series) < 3:
        raise ValueError(f"Need at least 3 data points to forecast. Got {len(series)}.")

    # X = time indices (0, 1, 2, 3...), reshaped for sklearn
    X = np.arange(len(series)).reshape(-1, 1)
    y = series.values

    model = LinearRegression()
    model.fit(X, y)

    # R² on training data
    y_pred_train = model.predict(X)
    score = r2_score(y, y_pred_train)

    # Project forward
    future_X = np.arange(len(series), len(series) + periods_ahead).reshape(-1, 1)
    future_y = model.predict(future_X)

    slope = float(model.coef_[0])
    if slope > 0.01 * abs(y.mean()):
        direction = "up"
    elif slope < -0.01 * abs(y.mean()):
        direction = "down"
    else:
        direction = "flat"

    return ForecastResult(
        target_column=target_column,
        historical_values=[round(float(v), 2) for v in y],
        forecast_values=[round(float(v), 2) for v in future_y],
        periods_ahead=periods_ahead,
        r2_score=round(score, 4),
        trend_direction=direction,
        trend_slope=round(slope, 4),
    )
