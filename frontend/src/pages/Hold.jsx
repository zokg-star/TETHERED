import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const HOLD_DURATION_MS = 12000;

const LOG_LINES = [
  "INIT  — handshake established",
  "OK    — profile ingested",
  "RUN   — sector candidates: 4,812",
  "OK    — compliance index referenced",
  "RUN   — response vectors analyzed",
  "OK    — profile class assigned",
  "RUN   — narrowing candidate pool",
  "RUN   — second-pass elimination",
  "OK    — pool reduced to 7",
  "RUN   — temporal forecast",
  "OK    — resonance coefficient: 0.91",
  "RUN   — encrypting record",
  "OK    — anomaly check passed",
  "RUN   — finalizing assignment",
  "OK    — assignment confirmed",
  "OK    — awaiting synchronization",
];

export default function Hold() {
  const navigate = useNavigate();
  const { sessionId, assignMatch } = useSession();
  const [progress, setProgress] = useState(0);
  const [visibleLines, setVisibleLines] = useState([]);
  const [statusReady, setStatusReady] = useState(false);

  useEffect(() => {
    const captureSessionId = sessionId;
    const captureAssignMatch = assignMatch;
    const start = Date.now();
    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed >= HOLD_DURATION_MS) clearInterval(progressInterval);
    }, 100);

    const lineInterval = setInterval(() => {
      setVisibleLines((prev) => {
        if (prev.length >= LOG_LINES.length) return prev;
        return [...prev, LOG_LINES[prev.length]];
      });
    }, HOLD_DURATION_MS / (LOG_LINES.length + 1));

    const finishTimer = setTimeout(async () => {
      if (captureSessionId) {
        try { await captureAssignMatch(); } catch (_) {}
      }
      setStatusReady(true);
      clearInterval(progressInterval);
      clearInterval(lineInterval);
      setProgress(100);
    }, HOLD_DURATION_MS);

    return () => {
      clearInterval(progressInterval);
      clearInterval(lineInterval);
      clearTimeout(finishTimer);
    };
  }, [sessionId, assignMatch]);

  return (
    <Shell phase="HOLD" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage">STAGE 04 / 05</div>
        <h1 className="page-title" data-testid="hold-title">ASSIGNMENT</h1>
        <p className="page-lede">
          Matching your profile against available candidates. This will take a moment.
        </p>
      </div>

      <div className="terminal" data-testid="hold-terminal-log">
        {visibleLines.map((line, i) => {
          const isOk = line.startsWith("OK");
          return (
            <div key={i} className={`terminal-line ${isOk ? "is-ok" : ""}`}>
              <span className="terminal-tick">·</span>
              <span>{line}</span>
            </div>
          );
        })}
        {!statusReady && <div className="terminal-cursor" aria-hidden="true" />}
      </div>

      <div className="thin-progress">
        <div className="thin-progress-meta">
          <span>PROGRESS</span>
          <span data-testid="hold-progress-value">{Math.floor(progress)}%</span>
        </div>
        <div className="thin-progress-bar" data-testid="hold-progress-bar">
          <div className="thin-progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <button
        className="primary-action"
        style={{ marginTop: 22 }}
        disabled={!statusReady}
        onClick={() => navigate("/sync")}
        data-testid="hold-check-status-button"
      >
        {statusReady ? "VIEW ASSIGNMENT" : "CHECK STATUS"}
      </button>
    </Shell>
  );
}
