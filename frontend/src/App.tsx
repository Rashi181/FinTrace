// src/App.tsx
// -----------------------------------------------------------
// CONCEPT: Component Composition + State Lifting
//
// App is the "parent" component. It owns shared state like
// which session is selected. Child components receive data
// as props and call callbacks to inform the parent of events.
//
// STATE LIFTING: if two components need the same data, lift
// state to their nearest common ancestor. Here, both the
// sidebar and the main panel need `selectedSession`, so App owns it.
//
// TABS: a simple string enum drives which panel is shown.
// No router needed for a small app like this.
//
// LEARN: https://react.dev/learn/sharing-state-between-components
// -----------------------------------------------------------

import { useState, useEffect } from "react";
import { listSessions, getSession } from "./api/client";
import type { Session, SessionDetail, QueryResult } from "./types";
import UploadPanel from "./components/UploadPanel";
import QueryPanel from "./components/QueryPanel";
import ForecastChart from "./components/ForecastChart";
import HistoryPanel from "./components/HistoryPanel";

type Tab = "query" | "forecast" | "history";

export default function App() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<SessionDetail | null>(null);
  const [tab, setTab] = useState<Tab>("query");
  const [queryRefresh, setQueryRefresh] = useState(0);
  const [showUpload, setShowUpload] = useState(false);

  // Load sessions on mount
  useEffect(() => {
    listSessions().then(setSessions).catch(console.error);
  }, []);

  // Load detail when selection changes
  useEffect(() => {
    if (!selectedId) return;
    getSession(selectedId).then(setSelectedDetail).catch(console.error);
  }, [selectedId]);

  const handleUploaded = (session: Session) => {
    setSessions((prev) => [session, ...prev]);
    setSelectedId(session.id);
    setShowUpload(false);
    setTab("query");
  };

  const handleNewQuery = (_q: QueryResult) => {
    setQueryRefresh((n) => n + 1);
  };

  return (
    <div style={{ display: "flex", height: "100vh", background: "#020617", color: "#f1f5f9", fontFamily: "system-ui, -apple-system, sans-serif" }}>

      {/* ── Sidebar ── */}
      <div style={{ width: "240px", minWidth: "240px", background: "#0b1221", borderRight: "1px solid #1e293b", display: "flex", flexDirection: "column" }}>
        {/* Logo */}
        <div style={{ padding: "20px 16px", borderBottom: "1px solid #1e293b" }}>
          <div style={{ fontFamily: "monospace", fontSize: "16px", fontWeight: 700, color: "#6366f1", letterSpacing: "-0.5px" }}>
            Fin<span style={{ color: "#22d3ee" }}>Trace</span>
          </div>
          <div style={{ color: "#475569", fontSize: "10px", marginTop: "2px" }}>AI Finance Analyst</div>
        </div>

        {/* Datasets */}
        <div style={{ padding: "12px 10px", flex: 1, overflow: "auto" }}>
          <div style={{ color: "#475569", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 6px", marginBottom: "8px" }}>
            Datasets
          </div>

          <button
            onClick={() => setShowUpload(!showUpload)}
            style={{
              width: "100%",
              padding: "8px 10px",
              background: showUpload ? "#1e293b" : "transparent",
              border: "1px dashed #334155",
              borderRadius: "6px",
              color: "#64748b",
              fontSize: "12px",
              cursor: "pointer",
              marginBottom: "6px",
              textAlign: "left",
            }}
          >
            + New Dataset
          </button>

          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => { setSelectedId(s.id); setShowUpload(false); }}
              style={{
                width: "100%",
                padding: "8px 10px",
                background: selectedId === s.id ? "#1e293b" : "transparent",
                border: "none",
                borderRadius: "6px",
                color: selectedId === s.id ? "#e2e8f0" : "#94a3b8",
                fontSize: "12px",
                cursor: "pointer",
                textAlign: "left",
                marginBottom: "2px",
              }}
            >
              <div style={{ fontWeight: 600 }}>{s.name}</div>
              <div style={{ color: "#475569", fontSize: "11px" }}>{s.row_count} rows · {s.columns.length} cols</div>
            </button>
          ))}

          {sessions.length === 0 && !showUpload && (
            <p style={{ color: "#334155", fontSize: "12px", padding: "10px 6px" }}>
              Upload a CSV to get started.
            </p>
          )}
        </div>
      </div>

      {/* ── Main ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {showUpload || !selectedId ? (
          <UploadPanel onUploaded={handleUploaded} />
        ) : (
          <>
            {/* Tab bar */}
            <div style={{ borderBottom: "1px solid #1e293b", padding: "0 24px", display: "flex", gap: "4px", paddingTop: "6px" }}>
              {([["query", "Ask AI"], ["forecast", "Forecast"], ["history", "Audit Log"]] as [Tab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  style={{
                    padding: "10px 16px",
                    background: "none",
                    border: "none",
                    borderBottom: tab === id ? "2px solid #6366f1" : "2px solid transparent",
                    color: tab === id ? "#6366f1" : "#64748b",
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: tab === id ? 600 : 400,
                  }}
                >
                  {label}
                </button>
              ))}

              {/* Dataset info */}
              <div style={{ marginLeft: "auto", padding: "10px 0", color: "#475569", fontSize: "12px", alignSelf: "center" }}>
                {selectedDetail?.name} — {selectedDetail?.row_count} rows
              </div>
            </div>

            {/* Panel content */}
            <div style={{ flex: 1, overflow: "auto", paddingTop: "20px" }}>
              {tab === "query" && (
                <QueryPanel sessionId={selectedId} onNewQuery={handleNewQuery} />
              )}
              {tab === "forecast" && selectedDetail && (
                <ForecastChart sessionId={selectedId} session={selectedDetail} />
              )}
              {tab === "history" && (
                <HistoryPanel sessionId={selectedId} refresh={queryRefresh} />
              )}
            </div>

            {/* Data preview table */}
            {selectedDetail && tab === "query" && (
              <div style={{ borderTop: "1px solid #1e293b", padding: "14px 24px", overflow: "auto", maxHeight: "180px" }}>
                <div style={{ color: "#475569", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "8px" }}>
                  Dataset Preview (first 5 rows)
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                  <thead>
                    <tr>
                      {selectedDetail.columns.map((col) => (
                        <th key={col} style={{ padding: "4px 12px", textAlign: "left", color: "#64748b", borderBottom: "1px solid #1e293b", fontWeight: 600 }}>
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDetail.preview.map((row, i) => (
                      <tr key={i}>
                        {selectedDetail.columns.map((col) => (
                          <td key={col} style={{ padding: "4px 12px", color: "#94a3b8", borderBottom: "1px solid #0f172a", fontFamily: "monospace" }}>
                            {String(row[col] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
