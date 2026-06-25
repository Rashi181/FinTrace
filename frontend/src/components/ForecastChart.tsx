// src/components/ForecastChart.tsx
// -----------------------------------------------------------
// CONCEPT: Data visualization with Recharts
//
// Recharts is a React charting library built on D3.
// You give it data as an array of objects and tell it
// which keys map to which axes.
//
// COMBO CHART PATTERN:
// We show historical data (solid line) + forecast (dashed line)
// on the same chart, separated by a reference line at the
// transition point. This is a real pattern used in finance tools.
//
// INSTALL: npm install recharts
// LEARN: https://recharts.org/en-US/examples
// -----------------------------------------------------------

import { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ReferenceLine, ResponsiveContainer
} from "recharts";
import { createForecast } from "../api/client";
import type { ForecastResult, SessionDetail } from "../types";

interface Props {
  sessionId: number;
  session: SessionDetail;
}

export default function ForecastChart({ sessionId, session }: Props) {
  const [targetCol, setTargetCol] = useState(session.columns[1] || "");
  const [periodsAhead, setPeriodsAhead] = useState(4);
  const [forecast, setForecast] = useState<ForecastResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericColumns = session.columns.filter((col) => {
    const vals = session.preview.map((row) => row[col]);
    return vals.some((v) => typeof v === "number" || !isNaN(Number(v)));
  });

  const handleForecast = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await createForecast(sessionId, targetCol, periodsAhead);
      setForecast(result);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Build chart data: historical + forecast merged
  const chartData = forecast
    ? [
        ...forecast.historical_values.map((v, i) => ({
          period: `P${i + 1}`,
          historical: v,
          forecast: null,
        })),
        ...forecast.forecast_values.map((v, i) => ({
          period: `F${i + 1}`,
          historical: null,
          forecast: v,
        })),
      ]
    : [];

  const trendIcon = forecast?.trend_direction === "up" ? "↑" : forecast?.trend_direction === "down" ? "↓" : "→";
  const trendColor = forecast?.trend_direction === "up" ? "#4ade80" : forecast?.trend_direction === "down" ? "#f87171" : "#fbbf24";

  return (
    <div style={{ padding: "0 24px 24px" }}>
      <h3 style={{ color: "#94a3b8", fontSize: "13px", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "16px" }}>
        Forecast
      </h3>

      {/* Controls */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
        <select
          value={targetCol}
          onChange={(e) => setTargetCol(e.target.value)}
          style={{ padding: "8px 12px", background: "#1e293b", border: "1px solid #334155", borderRadius: "6px", color: "#f1f5f9", fontSize: "13px" }}
        >
          {numericColumns.map((col) => (
            <option key={col} value={col}>{col}</option>
          ))}
        </select>

        <select
          value={periodsAhead}
          onChange={(e) => setPeriodsAhead(Number(e.target.value))}
          style={{ padding: "8px 12px", background: "#1e293b", border: "1px solid #334155", borderRadius: "6px", color: "#f1f5f9", fontSize: "13px" }}
        >
          {[2, 4, 6, 8].map((n) => (
            <option key={n} value={n}>{n} periods ahead</option>
          ))}
        </select>

        <button
          onClick={handleForecast}
          disabled={loading}
          style={{ padding: "8px 18px", background: "#6366f1", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: 600 }}
        >
          {loading ? "Running…" : "Run Forecast"}
        </button>
      </div>

      {error && <p style={{ color: "#f87171", fontSize: "13px" }}>{error}</p>}

      {forecast && (
        <>
          {/* Stats row */}
          <div style={{ display: "flex", gap: "16px", marginBottom: "20px" }}>
            {[
              { label: "Trend", value: `${trendIcon} ${forecast.trend_direction}`, color: trendColor },
              { label: "Model fit (R²)", value: forecast.r2_score.toFixed(3), color: forecast.r2_score > 0.8 ? "#4ade80" : "#fbbf24" },
              { label: "Slope / period", value: forecast.trend_slope.toLocaleString(), color: "#e2e8f0" },
            ].map(({ label, value, color }) => (
              <div key={label} style={{ background: "#1e293b", borderRadius: "8px", padding: "12px 16px", flex: 1 }}>
                <div style={{ color: "#64748b", fontSize: "11px", textTransform: "uppercase", marginBottom: "4px" }}>{label}</div>
                <div style={{ color, fontSize: "18px", fontWeight: 700, fontFamily: "monospace" }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Chart */}
          <div style={{ background: "#0f172a", borderRadius: "10px", padding: "20px" }}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="period" stroke="#475569" tick={{ fill: "#64748b", fontSize: 11 }} />
                <YAxis stroke="#475569" tick={{ fill: "#64748b", fontSize: 11 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                <Tooltip
                  contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "6px", color: "#f1f5f9" }}
                  formatter={(value: any) => value?.toLocaleString()}
                />
                <Legend wrapperStyle={{ color: "#94a3b8", fontSize: "12px" }} />
                <ReferenceLine x={`P${forecast.historical_values.length}`} stroke="#334155" strokeDasharray="4 4" label={{ value: "Now", fill: "#64748b", fontSize: 11 }} />
                <Line type="monotone" dataKey="historical" stroke="#6366f1" strokeWidth={2} dot={{ fill: "#6366f1" }} connectNulls={false} name="Historical" />
                <Line type="monotone" dataKey="forecast" stroke="#22d3ee" strokeWidth={2} strokeDasharray="6 3" dot={{ fill: "#22d3ee" }} connectNulls={false} name="Forecast" />
              </LineChart>
            </ResponsiveContainer>

            {forecast.r2_score < 0.5 && (
              <p style={{ color: "#fbbf24", fontSize: "12px", marginTop: "12px", borderTop: "1px solid #1e293b", paddingTop: "12px" }}>
                ⚠ R² = {forecast.r2_score.toFixed(3)} — low model fit. This data may not follow a linear trend. Treat this forecast with caution.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
