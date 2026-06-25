// src/components/HistoryPanel.tsx
// The audit trail — every query ever made, displayed in a timeline.

import { useEffect, useState } from "react";
import { getQueryHistory } from "../api/client";
import type { QueryResult } from "../types";

interface Props {
  sessionId: number;
  refresh: number;   // increment this from parent to trigger reload
}

export default function HistoryPanel({ sessionId, refresh }: Props) {
  const [history, setHistory] = useState<QueryResult[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    getQueryHistory(sessionId).then(setHistory).catch(console.error);
  }, [sessionId, refresh]);

  if (history.length === 0) {
    return (
      <div style={{ padding: "24px", color: "#475569", fontSize: "13px", textAlign: "center" }}>
        No queries yet. Ask a question above.
      </div>
    );
  }

  return (
    <div style={{ padding: "0 24px 24px" }}>
      <h3 style={{ color: "#94a3b8", fontSize: "13px", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "16px" }}>
        Audit Trail — {history.length} queries
      </h3>

      {history.map((q) => (
        <div key={q.id} style={{ borderLeft: "2px solid #1e293b", paddingLeft: "16px", marginBottom: "16px" }}>
          <button
            onClick={() => setExpanded(expanded === q.id ? null : q.id)}
            style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left", width: "100%", padding: 0 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#e2e8f0", fontSize: "13px" }}>{q.question}</span>
              <span style={{ color: "#475569", fontSize: "11px", whiteSpace: "nowrap", marginLeft: "12px" }}>
                {new Date(q.created_at).toLocaleTimeString()}
              </span>
            </div>
            <p style={{ color: "#64748b", fontSize: "12px", margin: "4px 0 0" }}>
              {q.answer.slice(0, 90)}{q.answer.length > 90 ? "…" : ""}
            </p>
          </button>

          {expanded === q.id && (
            <div style={{ marginTop: "10px", background: "#0f172a", borderRadius: "8px", padding: "14px" }}>
              <p style={{ color: "#cbd5e1", fontSize: "13px", lineHeight: 1.65, marginBottom: "12px" }}>{q.answer}</p>
              <div style={{ borderTop: "1px solid #1e293b", paddingTop: "10px" }}>
                {q.reasoning_steps.map((s) => (
                  <div key={s.step_number} style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
                    <span style={{ color: "#6366f1", fontSize: "11px", fontWeight: 700, minWidth: "16px" }}>{s.step_number}.</span>
                    <span style={{ color: "#64748b", fontSize: "12px", lineHeight: 1.6 }}>{s.text}</span>
                  </div>
                ))}
              </div>
              <div style={{ fontFamily: "monospace", fontSize: "10px", color: "#334155", marginTop: "10px" }}>
                {q.version_hash}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
