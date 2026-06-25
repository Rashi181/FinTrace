// src/api/client.ts
// -----------------------------------------------------------
// CONCEPT: Centralized API Client
//
// Instead of writing fetch() everywhere in your components,
// you put all API calls here. Benefits:
// - Change the base URL in one place
// - Handle errors consistently
// - Easy to mock in tests
//
// PATTERN: Each function corresponds to one backend endpoint.
// Return types match the TypeScript interfaces in types/index.ts
//
// LEARN:
//   https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
//   https://developer.mozilla.org/en-US/docs/Web/API/FormData
// -----------------------------------------------------------

import type { Session, SessionDetail, QueryResult, ForecastResult, CompareResult } from "../types";

const BASE_URL = "http://localhost:8000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

// ── Sessions ──────────────────────────────────────────────

export async function uploadCSV(file: File, name: string): Promise<Session> {
  const form = new FormData();
  form.append("file", file);
  form.append("name", name);
  return request<Session>("/sessions/upload", { method: "POST", body: form });
}

export async function listSessions(): Promise<Session[]> {
  return request<Session[]>("/sessions/");
}

export async function getSession(id: number): Promise<SessionDetail> {
  return request<SessionDetail>(`/sessions/${id}`);
}

export async function deleteSession(id: number): Promise<void> {
  await request(`/sessions/${id}`, { method: "DELETE" });
}

// ── Queries ───────────────────────────────────────────────

export async function askQuestion(sessionId: number, question: string): Promise<QueryResult> {
  return request<QueryResult>(`/queries/${sessionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
}

export async function getQueryHistory(sessionId: number): Promise<QueryResult[]> {
  return request<QueryResult[]>(`/queries/${sessionId}/history`);
}

export async function compareQueries(hashA: string, hashB: string): Promise<CompareResult> {
  return request<CompareResult>(`/queries/compare/${hashA}/${hashB}`);
}

// ── Forecasts ─────────────────────────────────────────────

export async function createForecast(
  sessionId: number,
  targetColumn: string,
  periodsAhead: number = 4
): Promise<ForecastResult> {
  return request<ForecastResult>(`/forecasts/${sessionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target_column: targetColumn, periods_ahead: periodsAhead }),
  });
}

export async function listForecasts(sessionId: number): Promise<ForecastResult[]> {
  return request<ForecastResult[]>(`/forecasts/${sessionId}`);
}
