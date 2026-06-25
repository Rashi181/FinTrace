// src/components/UploadPanel.tsx
// -----------------------------------------------------------
// CONCEPT: React Controlled Components + File Handling
//
// useState: the React hook for component-local state.
// Every time state changes, React re-renders only this component.
//
// onChange on <input type="file">: fires when user picks a file.
// e.target.files[0]: the actual File object (browser API).
//
// LEARN:
//   https://react.dev/learn/state-a-components-memory
//   https://react.dev/learn/responding-to-events
// -----------------------------------------------------------

import { useState, useRef } from "react";
import { uploadCSV } from "../api/client";
import type { Session } from "../types";

interface Props {
  onUploaded: (session: Session) => void;
}

export default function UploadPanel({ onUploaded }: Props) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    setFile(f);
    setName(f.name.replace(".csv", ""));
    setError(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f?.name.endsWith(".csv")) handleFile(f);
    else setError("Please drop a CSV file.");
  };

  const handleSubmit = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const session = await uploadCSV(file, name || file.name);
      onUploaded(session);
      setFile(null);
      setName("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "24px", maxWidth: "560px" }}>
      <h2 style={{ fontFamily: "monospace", marginBottom: "16px", letterSpacing: "-0.5px" }}>
        Upload Dataset
      </h2>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${dragging ? "#6366f1" : "#334155"}`,
          borderRadius: "8px",
          padding: "40px",
          textAlign: "center",
          cursor: "pointer",
          background: dragging ? "#1e1b4b" : "#0f172a",
          transition: "all 0.15s ease",
          color: file ? "#a5f3fc" : "#64748b",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          style={{ display: "none" }}
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        {file ? (
          <span>✓ {file.name} ({(file.size / 1024).toFixed(1)} KB)</span>
        ) : (
          <span>Drop a CSV here or click to browse</span>
        )}
      </div>

      {/* Dataset name */}
      {file && (
        <div style={{ marginTop: "16px" }}>
          <label style={{ display: "block", color: "#94a3b8", marginBottom: "6px", fontSize: "13px" }}>
            Dataset name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Q2 2024 Revenue"
            style={{
              width: "100%",
              padding: "10px 14px",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "6px",
              color: "#f1f5f9",
              fontSize: "14px",
              boxSizing: "border-box",
            }}
          />
        </div>
      )}

      {error && (
        <p style={{ color: "#f87171", marginTop: "10px", fontSize: "13px" }}>{error}</p>
      )}

      <button
        onClick={handleSubmit}
        disabled={!file || loading}
        style={{
          marginTop: "16px",
          padding: "10px 24px",
          background: file ? "#6366f1" : "#1e293b",
          color: file ? "white" : "#475569",
          border: "none",
          borderRadius: "6px",
          cursor: file ? "pointer" : "not-allowed",
          fontSize: "14px",
          fontWeight: 600,
          width: "100%",
        }}
      >
        {loading ? "Uploading..." : "Upload Dataset"}
      </button>
    </div>
  );
}
