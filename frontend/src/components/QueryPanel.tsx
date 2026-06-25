// src/components/QueryPanel.tsx
// -----------------------------------------------------------
// CONCEPT: Async state management in React
//
// When you call an API, three states exist:
// 1. idle      — nothing happening yet
// 2. loading   — waiting for response
// 3. done      — result (or error) received
//
// You model this with useState. The UI reacts to state changes
// automatically — that's the core idea of React.
//
// REASONING TRACE UI:
// The collapsible "How I got here" section is the key feature.
// It shows every step Claude took. This is the "auditable AI"
// that PhrasIQ sells. In your interview, point to this.
// -----------------------------------------------------------

import { useState } from "react";
import { askQuestion } from "../api/client";
import type { QueryResult } from "../types";

interface Props {
  sessionId: number;
  onNewQuery: (q: QueryResult) => void;
}

export default function QueryPanel({ sessionId, onNewQuery }: Props) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<QueryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [traceOpen, setTraceOpen] = useState(true);

  const handleAsk = async () => {
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await askQuestion(sessionId, question);
      setResult(res);
      onNewQuery(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const confidenceColor = (c: number) =>
    c >= 0.75 ? "#4ade80" : c >= 0.5 ? "#fbbf24" : "#f87171";

  return (
    <div style={{ padding: "0 24px 24px" }}>
      {/* Input row */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAsk()}
          placeholder="Ask a question about this dataset…"
          style={{
            flex: 1,
            padding: "12px 16px",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "8px",
            color: "#f1f5f9",
            fontSize: "14px",
          }}
        />
        <button
          onClick={handleAsk}
          disabled={loading || !question.trim()}
          style={{
            padding: "12px 20px",
            background: "#6366f1",
            color: "white",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: 600,
            whiteSpace: "nowrap",
            opacity: loading ? 0.6 : 1,
          }}
        >
          {loading ? "Thinking…" : "Ask AI →"}
        </button>
      </div>

      {/* Suggestion chips */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
        {[
          "What is the revenue trend?",
          "Which quarter had highest profit?",
          "Is churn improving over time?",
          "What's the revenue growth rate?",
        ].map((q) => (
          <button
            key={q}
            onClick={() => setQuestion(q)}
            style={{
              padding: "6px 12px",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "20px",
              color: "#94a3b8",
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ background: "#450a0a", border: "1px solid #7f1d1d", borderRadius: "8px", padding: "14px", color: "#fca5a5", marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {/* Result card */}
      {result && (
        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "10px", overflow: "hidden" }}>
          {/* Answer header */}
          <div style={{ padding: "20px", borderBottom: "1px solid #1e293b" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px" }}>
              <span style={{ color: "#64748b", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                Answer
              </span>
              <span style={{
                fontSize: "12px",
                fontWeight: 700,
                color: confidenceColor(result.confidence),
                background: "#1e293b",
                padding: "3px 10px",
                borderRadius: "20px",
              }}>
                {Math.round(result.confidence * 100)}% confidence
              </span>
            </div>
            <p style={{ color: "#e2e8f0", fontSize: "15px", lineHeight: 1.65, margin: 0 }}>
              {result.answer}
            </p>
          </div>

          {/* Reasoning trace */}
          <div>
            <button
              onClick={() => setTraceOpen(!traceOpen)}
              style={{
                width: "100%",
                padding: "14px 20px",
                background: "none",
                border: "none",
                borderBottom: traceOpen ? "1px solid #1e293b" : "none",
                color: "#94a3b8",
                fontSize: "12px",
                cursor: "pointer",
                display: "flex",
                justifyContent: "space-between",
                textAlign: "left",
              }}
            >
              <span>🔍 Reasoning Trace — {result.reasoning_steps.length} steps</span>
              <span>{traceOpen ? "▲ hide" : "▼ show"}</span>
            </button>

            {traceOpen && (
              <div style={{ padding: "16px 20px" }}>
                {result.reasoning_steps.map((step) => (
                  <div key={step.step_number} style={{ display: "flex", gap: "12px", marginBottom: "12px" }}>
                    <span style={{
                      minWidth: "24px",
                      height: "24px",
                      background: "#1e293b",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "11px",
                      color: "#6366f1",
                      fontWeight: 700,
                    }}>
                      {step.step_number}
                    </span>
                    <p style={{ color: "#cbd5e1", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
                      {step.text}
                    </p>
                  </div>
                ))}

                {/* Data used + hash */}
                <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid #1e293b" }}>
                  {result.data_used.length > 0 && (
                    <div style={{ marginBottom: "8px" }}>
                      <span style={{ color: "#64748b", fontSize: "11px", textTransform: "uppercase" }}>
                        Columns referenced:
                      </span>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
                        {result.data_used.map((col) => (
                          <span key={col} style={{ background: "#1e293b", color: "#67e8f9", fontSize: "11px", padding: "2px 8px", borderRadius: "4px", fontFamily: "monospace" }}>
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div style={{ fontFamily: "monospace", fontSize: "10px", color: "#334155", marginTop: "8px" }}>
                    hash: {result.version_hash}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
