# app/main.py
# -----------------------------------------------------------
# CONCEPT: FastAPI Application Setup
#
# This is where everything gets wired together.
#
# CORS (Cross-Origin Resource Sharing):
# Your React frontend runs on localhost:5173.
# Your FastAPI backend runs on localhost:8000.
# Browsers block cross-origin requests by default.
# CORSMiddleware tells the browser "yes, this is allowed."
# Without it, your frontend gets a CORS error and can't talk
# to the backend.
#
# LEARN: https://fastapi.tiangolo.com/tutorial/cors/
# -----------------------------------------------------------

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import sessions, queries, forecasts

app = FastAPI(
    title="FinTrace API",
    description="AI-powered financial analysis with auditable reasoning traces.",
    version="0.1.0",
)

# Allow React dev server to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sessions.router)
app.include_router(queries.router)
app.include_router(forecasts.router)


@app.get("/")
def root():
    return {
        "status": "ok",
        "docs": "/docs",        # FastAPI auto-generates interactive docs here
        "message": "FinTrace API running",
    }


@app.get("/health")
def health():
    return {"healthy": True}
