import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const HOLD_MS = 10000;

const LINES = [
  "INIT  — handshake established",
  "OK    — profile ingested",
  "RUN   — sector candidates: 4,812",
  "OK    — written responses parsed",
  "RUN   — embedding behavioral signal",
  "OK    — profile class assigned",
  "RUN   — candidate matching",
  "OK    — top 7 candidates extracted",
  "RUN   — temporal forecast",
  "OK    — resonance coefficient computed",
  "RUN   — encrypting record",
  "OK    — assignment confirmed",
];

export default function Hold() {
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const start = Date.now();
    const pI = setInterval(() => {
      const elapsed = Date.now() - start;
      setProgress(Math.min(100, (elapsed / HOLD_MS) * 100));
      if (elapsed >= HOLD_MS) clearInterval(pI);
    }, 80);
    const lI = setInterval(() => {
      setVisible(prev => prev.length >= LINES.length ? prev : [...prev, LINES[prev.length]]);
    }, HOLD_MS / (LINES.length + 1));
    const done = setTimeout(async () => {
      try { await api.assignMatch(); } catch {}
      await refresh();
      setReady(true);
      setProgress(100);
      clearInterval(pI);
      clearInterval(lI);
    }, HOLD_MS);
    return () => { clearInterval(pI); clearInterval(lI); clearTimeout(done); };
  }, [refresh]);

  return (
    <Shell phase="HOLD" sessionShort={user?.id?.slice(-6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage">ASSIGNMENT IN PROGRESS</div>
        <h1 className="page-title">PROCESSING</h1>
        <p className="page-lede">
          Matching your profile against available candidates. This will take a moment.
        </p>
      </div>

      <div className="terminal" data-testid="hold-terminal-log">
        {visible.map((l, i) => (
          <div key={i} className={`terminal-line ${l.startsWith("OK") ? "is-ok" : ""}`}>
            <span className="terminal-tick">·</span><span>{l}</span>
          </div>
        ))}
        {!ready && <div className="terminal-cursor" />}
      </div>

      <div className="thin-progress">
        <div className="thin-progress-meta">
          <span>PROGRESS</span><span data-testid="hold-progress-value">{Math.floor(progress)}%</span>
        </div>
        <div className="thin-progress-bar"><div className="thin-progress-fill" style={{ width: `${progress}%` }} /></div>
      </div>

      <button
        className="primary-action"
        style={{ marginTop: 22 }}
        disabled={!ready}
        onClick={() => navigate("/app/match")}
        data-testid="hold-check-status-button"
      >
        {ready ? "VIEW ASSIGNMENT" : "PLEASE WAIT"}
      </button>
    </Shell>
  );
}
