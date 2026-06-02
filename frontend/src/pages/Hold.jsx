import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const HOLD_DURATION_MS = 12000;

const LOG_LINES = [
  "[INIT] MAINFRAME HANDSHAKE // CHANNEL 0x88B ESTABLISHED",
  "[OK]  PSYCHE SIGNATURE INGESTED // VECTORS 0x04 LOCKED",
  "[..]  QUERYING SECTOR ASSIGNEES // BAND 0x12",
  "[OK]  COMPLIANCE INDEX CROSS-REFERENCE COMPLETE",
  "[..]  EVALUATING EMOTIONAL VOLATILITY DEFICIT",
  "[OK]  PROFILE CLASS ASSIGNED // NODE-CLASS-3",
  "[..]  PURGING NON-COMPLIANT CANDIDATES // PASS 1",
  "[..]  PURGING NON-COMPLIANT CANDIDATES // PASS 2",
  "[OK]  CANDIDATE POOL NARROWED TO 0x07",
  "[..]  EXECUTING TEMPORAL ARCHITECTURE FORECAST",
  "[OK]  ATTACHMENT RESONANCE COEFFICIENT: 0.91",
  "[..]  ENCRYPTING CIVIL LEDGER OVERLAY",
  "[!!]  ANOMALY DETECTED // VOLATILITY DELTA 0.04 // RESOLVED",
  "[..]  FINALIZING TETHER ROW // LOCKING NODE-ALPHA",
  "[OK]  STRUCTURAL OPTIMIZATION ASSIGNMENT CONFIRMED",
  "[OK]  COUNTERPART ALLOCATED // AWAITING SYNCHRONIZATION",
];

export default function Hold() {
  const navigate = useNavigate();
  const { sessionId, assignMatch } = useSession();
  const [progress, setProgress] = useState(0);
  const [visibleLines, setVisibleLines] = useState([]);
  const [statusReady, setStatusReady] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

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
      <div style={{ marginTop: 18 }}>
        <div className="system-mono-small">// STAGE 4 OF 5 // THE HOLD</div>
        <h1 className="system-title" style={{ marginTop: 8 }} data-testid="hold-title">
          ALGORITHMIC CALCULATION
        </h1>
        <p className="system-body" style={{ marginTop: 14 }}>
          THE SYSTEM IS EVALUATING YOUR PSYCHOLOGICAL MATRIX AGAINST DISPOSITION
          RECORDS IN YOUR SECTOR CODES.
        </p>
        <p className="system-alert" style={{ marginTop: 14 }}>
          ISOLATION PROTOCOL ACTIVE. DO NOT CLOSE THIS NODE. DELAY EQUALS COMPLIANCE.
        </p>
      </div>

      <div className="terminal-log" data-testid="hold-terminal-log">
        {visibleLines.map((line, i) => (
          <div
            key={i}
            className={`line ${line.startsWith("[!!]") ? "crimson" : line.startsWith("[OK]") ? "bright" : ""}`}
          >
            {line}
          </div>
        ))}
        <div className="line" style={{ color: "#FFFFFF" }}>
          {!statusReady ? "█" : "[OK]  ENTER ALIGNMENT RECOURSE NOW"}
        </div>
      </div>

      <div>
        <div className="system-mono-small" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>MAINFRAME PROGRESS</span>
          <span data-testid="hold-progress-value">{Math.floor(progress)}%</span>
        </div>
        <div className="system-progress" style={{ marginTop: 8 }} data-testid="hold-progress-bar">
          <div className="bar" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <button
        className="tether-btn"
        style={{ marginTop: 24 }}
        disabled={!statusReady}
        onClick={() => navigate("/sync")}
        data-testid="hold-check-status-button"
      >
        {statusReady ? "[ COMPATIBILITY ALLOCATION LOCATED // ENTER RECOURSE ]" : "[ CHECK SYSTEM STATUS ]"}
      </button>
    </Shell>
  );
}
