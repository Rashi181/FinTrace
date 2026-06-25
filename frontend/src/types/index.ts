// src/types/index.ts
// -----------------------------------------------------------
// CONCEPT: TypeScript Interfaces
//
// These mirror the Pydantic schemas in the backend exactly.
// WHY: TypeScript will catch mismatches at compile time.
// If the backend returns { version_hash: string } and you
// try to access result.versionHash, TypeScript errors before
// you even run the app.
//
// RULE: every API response should have a corresponding type here.
// -----------------------------------------------------------

export interface Session {
  id: number;
  name: string;
  created_at: string;
  row_count: number;
  columns: string[];
}

export interface SessionDetail extends Session {
  preview: Record<string, unknown>[];
}

export interface ReasoningStep {
  step_number: number;
  text: string;
}

export interface QueryResult {
  id: number;
  question: string;
  answer: string;
  reasoning_steps: ReasoningStep[];
  data_used: string[];
  confidence: number;
  version_hash: string;
  created_at: string;
}

export interface ForecastResult {
  id: number;
  target_column: string;
  historical_values: number[];
  forecast_values: number[];
  periods_ahead: number;
  r2_score: number;
  trend_direction: "up" | "down" | "flat" | "unknown";
  trend_slope: number;
  created_at: string;
}

export interface CompareResult {
  query_a: {
    question: string;
    answer: string;
    confidence: number;
    created_at: string;
  };
  query_b: {
    question: string;
    answer: string;
    confidence: number;
    created_at: string;
  };
  same_question: boolean;
  confidence_delta: number;
}
