import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const HOLD_REQUIRED_MS = 3000;

export default function Sync() {
  const navigate = useNavigate();
  const { sessionId, match, synchronize } = useSession();
  const [pressing, setPressing] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);
  const [desync, setDesync] = useState(false);
  const [counterpartActive, setCounterpartActive] = useState(false);
  const pressTimerRef = useRef(null);
  const progressTimerRef = useRef(null);

  useEffect(() => () => {
    clearTimeout(pressTimerRef.current);
    clearInterval(progressTimerRef.current);
  }, []);

  const start = () => {
    if (synced || syncing) return;
    setPressing(true);
    setDesync(false);

    // Mock: counterpart "joins" 600ms after we start, to give that "simultaneous" feel
    setTimeout(() => setCounterpartActive(true), 600);

    const startTs = Date.now();
    progressTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTs;
      setHoldProgress(Math.min(100, (elapsed / HOLD_REQUIRED_MS) * 100));
    }, 50);

    pressTimerRef.current = setTimeout(async () => {
      clearInterval(progressTimerRef.current);
      setHoldProgress(100);
      setSyncing(true);
      try {
        if (sessionId) await synchronize();
      } catch (_) {}
      setTimeout(() => {
        setSyncing(false);
        setSynced(true);
        setTimeout(() => navigate("/tethered"), 1400);
      }, 1200);
    }, HOLD_REQUIRED_MS);
  };

  const stop = () => {
    if (synced) return;
    clearTimeout(pressTimerRef.current);
    clearInterval(progressTimerRef.current);
    setPressing(false);
    setCounterpartActive(false);
    if (holdProgress > 8 && holdProgress < 100) {
      setDesync(true);
      setTimeout(() => setDesync(false), 1500);
    }
    setHoldProgress(0);
  };

  return (
    <Shell phase="SYNC" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div style={{ marginTop: 18 }}>
        <div className="system-mono-small">// STAGE 5 OF 5 // DUAL-PULSE SYNCHRONIZATION</div>
        <h1 className="system-title" style={{ marginTop: 8 }} data-testid="sync-title">
          THE SYNCHRONIZATION HUB
        </h1>
        <p className="system-body" style={{ marginTop: 14 }}>
          SYNCHRONOUS COMPLIANCE DEMANDED. PHYSICAL CONNECTIONS CANNOT BE INITIATED UNILATERALLY.
        </p>
        <p className="system-alert" style={{ marginTop: 12 }}>
          BOTH CITIZENS MUST MAINTAIN CONTACT AT THE EXACT SAME INSTANT.
        </p>
      </div>

      {/* Dual node header */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 24,
        border: "1px solid var(--system-line)",
        background: "#060606",
      }}>
        <div style={{ flex: 1, padding: 14, borderRight: "1px solid var(--system-line)" }}>
          <div className="system-mono-small" style={{ fontSize: 9 }}>NODE-ALPHA // YOU</div>
          <div
            className={pressing ? "text-crimson" : "text-white"}
            style={{ fontSize: 13, fontWeight: 800, marginTop: 6 }}
            data-testid="sync-alpha-status"
          >
            {synced ? "LOCKED" : pressing ? "PULSE ACTIVE" : "AWAITING"}
          </div>
        </div>
        <div style={{ flex: 1, padding: 14 }}>
          <div className="system-mono-small" style={{ fontSize: 9 }}>NODE-BETA // {match?.designation || "08-X"}</div>
          <div
            className={counterpartActive ? "text-crimson" : "text-dim"}
            style={{ fontSize: 13, fontWeight: 800, marginTop: 6 }}
            data-testid="sync-beta-status"
          >
            {synced ? "LOCKED" : counterpartActive ? "PULSE ACTIVE" : "WAIT"}
          </div>
        </div>
      </div>

      {/* Biometric pad */}
      <div
        className={`biometric-pad ${pressing ? "pressing" : ""} ${synced ? "synced" : ""}`}
        onMouseDown={start}
        onMouseUp={stop}
        onMouseLeave={stop}
        onTouchStart={(e) => { e.preventDefault(); start(); }}
        onTouchEnd={(e) => { e.preventDefault(); stop(); }}
        onTouchCancel={stop}
        data-testid="sync-biometric-pad"
        role="button"
        aria-label="Place thumb here"
      >
        <div className="thumb-print" />
      </div>

      <div className="text-center system-mono-small" style={{ fontSize: 10, marginTop: -8 }}>
        {synced
          ? "// BIOMETRIC ALIGNMENT ACHIEVED"
          : pressing
            ? "HOLD STEADY // DO NOT RELEASE"
            : "PLACE & HOLD THUMB FOR 3 SECONDS"}
      </div>

      {/* Hold progress meter */}
      <div style={{ marginTop: 20 }}>
        <div className="system-mono-small" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>SYNCHRONIZATION INTEGRITY</span>
          <span data-testid="sync-progress-value">{Math.floor(holdProgress)}%</span>
        </div>
        <div className="system-progress" style={{ marginTop: 6 }} data-testid="sync-progress-bar">
          <div className="bar" style={{ width: `${holdProgress}%`, background: pressing ? "var(--system-warning-crimson)" : "#fff" }} />
        </div>
      </div>

      <div className="flex-grow" />

      <div style={{ marginTop: 18, fontSize: 9, color: "#2a2a2a", textAlign: "center", letterSpacing: 2 }}>
        SYSTEM STATE: {syncing ? "VERIFYING" : synced ? "SYNCHRONIZED" : "UNRESOLVED"}
      </div>

      {desync && (
        <Overlay
          text="COMPLIANCE BREAK DETECTED. BIOMETRIC DISCONNECT. THE SYSTEM WAITS."
          variant="alert"
          testId="sync-desync-overlay"
        />
      )}
      {syncing && (
        <Overlay
          text="THE SYSTEM DETECTS FLESH VOLTAGE. ANALYZING MATCH SYNC ALIGNMENT…"
          variant="neutral"
          testId="sync-verifying-overlay"
        />
      )}
      {synced && (
        <Overlay
          text="BIOMETRIC ALIGNMENT ACHIEVED. RELATIONSHIP EXPIRATION SEQUENCE UNSEALED."
          variant="neutral"
          testId="sync-success-overlay"
        />
      )}
    </Shell>
  );
}
