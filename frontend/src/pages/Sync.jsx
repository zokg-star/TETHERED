import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const HOLD_REQUIRED_MS = 3000;

// Lightweight haptic + audio "heartbeat" while holding the biometric pad.
const useHeartbeat = () => {
  const audioCtxRef = useRef(null);
  const intervalRef = useRef(null);

  const ensureCtx = () => {
    if (!audioCtxRef.current) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtxRef.current = new AC();
    }
    return audioCtxRef.current;
  };

  const tick = (freq = 90, dur = 0.08, gain = 0.05) => {
    const ctx = ensureCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  };

  const start = () => {
    stop();
    if (navigator.vibrate) navigator.vibrate(30);
    // Heartbeat pair: thump-thump every ~900ms
    const beat = () => {
      tick(72, 0.09, 0.06);
      setTimeout(() => tick(56, 0.10, 0.05), 140);
      if (navigator.vibrate) navigator.vibrate([24, 90, 14]);
    };
    beat();
    intervalRef.current = setInterval(beat, 900);
  };

  const stop = () => {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
    if (navigator.vibrate) navigator.vibrate(0);
  };

  useEffect(() => () => stop(), []);

  return { start, stop };
};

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
  const counterpartTimerRef = useRef(null);
  const heartbeat = useHeartbeat();

  useEffect(() => () => {
    clearTimeout(pressTimerRef.current);
    clearTimeout(counterpartTimerRef.current);
    clearInterval(progressTimerRef.current);
  }, []);

  const start = () => {
    if (synced || syncing) return;
    setPressing(true);
    setDesync(false);
    heartbeat.start();

    counterpartTimerRef.current = setTimeout(() => setCounterpartActive(true), 600);

    const startTs = Date.now();
    progressTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTs;
      setHoldProgress(Math.min(100, (elapsed / HOLD_REQUIRED_MS) * 100));
    }, 50);

    pressTimerRef.current = setTimeout(async () => {
      clearInterval(progressTimerRef.current);
      heartbeat.stop();
      if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
      setHoldProgress(100);
      setSyncing(true);
      try {
        if (sessionId) await synchronize();
      } catch (_) {}
      setTimeout(() => {
        setSyncing(false);
        setSynced(true);
        setTimeout(() => navigate("/tethered"), 1200);
      }, 1100);
    }, HOLD_REQUIRED_MS);
  };

  const stop = () => {
    if (synced) return;
    clearTimeout(pressTimerRef.current);
    clearTimeout(counterpartTimerRef.current);
    clearInterval(progressTimerRef.current);
    heartbeat.stop();
    setPressing(false);
    setCounterpartActive(false);
    if (holdProgress > 8 && holdProgress < 100) {
      setDesync(true);
      if (navigator.vibrate) navigator.vibrate([80, 30, 80, 30, 80]);
      setTimeout(() => setDesync(false), 1400);
    }
    setHoldProgress(0);
  };

  return (
    <Shell phase="SYNC" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage">STAGE 05 / 05</div>
        <h1 className="page-title" data-testid="sync-title">SYNCHRONIZE</h1>
        <p className="page-lede">
          Both parties must register a simultaneous biometric signal to unlock the connection.
        </p>
      </div>

      <div className="sync-nodes">
        <div className="sync-node">
          <div className="sync-node-label">YOU</div>
          <div
            className={`sync-node-state ${pressing ? "is-active" : ""} ${synced ? "is-locked" : ""}`}
            data-testid="sync-alpha-status"
          >
            {synced ? "LOCKED" : pressing ? "ACTIVE" : "WAITING"}
          </div>
        </div>
        <div className="sync-node-sep" />
        <div className="sync-node">
          <div className="sync-node-label">SUBJECT {match?.designation?.replace(/^NODE-ASSIGNEE:\s*/i, "") || "—"}</div>
          <div
            className={`sync-node-state ${counterpartActive ? "is-active" : ""} ${synced ? "is-locked" : ""}`}
            data-testid="sync-beta-status"
          >
            {synced ? "LOCKED" : counterpartActive ? "ACTIVE" : "WAITING"}
          </div>
        </div>
      </div>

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

      <div className="sync-hint">
        {synced ? "ALIGNMENT COMPLETE" : pressing ? "HOLD STEADY" : "PRESS & HOLD FOR 3 SECONDS"}
      </div>

      <div className="thin-progress" style={{ marginTop: 18 }}>
        <div className="thin-progress-meta">
          <span>ALIGNMENT</span>
          <span data-testid="sync-progress-value">{Math.floor(holdProgress)}%</span>
        </div>
        <div className="thin-progress-bar" data-testid="sync-progress-bar">
          <div
            className={`thin-progress-fill ${pressing ? "is-active" : ""}`}
            style={{ width: `${holdProgress}%` }}
          />
        </div>
      </div>

      <div className="flex-grow" />

      <div className="page-foot">
        STATE: {syncing ? "VERIFYING" : synced ? "SYNCHRONIZED" : "AWAITING"}
      </div>

      {desync && (
        <Overlay
          text="Verification interrupted. Maintain contact to continue."
          variant="alert"
          testId="sync-desync-overlay"
        />
      )}
      {syncing && (
        <Overlay
          text="Verifying alignment…"
          variant="neutral"
          testId="sync-verifying-overlay"
        />
      )}
      {synced && (
        <Overlay
          text="Alignment confirmed. Connection unlocked."
          variant="neutral"
          testId="sync-success-overlay"
        />
      )}
    </Shell>
  );
}
