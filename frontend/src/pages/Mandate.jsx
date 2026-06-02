import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSession } from "@/context/SessionContext";

const HOLD_MS = 1400;

export default function Mandate() {
  const navigate = useNavigate();
  const { initialize } = useSession();
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const holdTimerRef = useRef(null);
  const progressTimerRef = useRef(null);

  useEffect(() => () => {
    clearTimeout(holdTimerRef.current);
    clearInterval(progressTimerRef.current);
  }, []);

  const startHold = () => {
    if (completing) return;
    setHolding(true);
    const start = Date.now();
    progressTimerRef.current = setInterval(() => {
      setHoldProgress(Math.min(100, ((Date.now() - start) / HOLD_MS) * 100));
    }, 30);
    holdTimerRef.current = setTimeout(async () => {
      clearInterval(progressTimerRef.current);
      setHoldProgress(100);
      setCompleting(true);
      try {
        await initialize();
        navigate("/identity");
      } catch (_) {
        setCompleting(false);
        setHolding(false);
        setHoldProgress(0);
      }
    }, HOLD_MS);
  };

  const stopHold = () => {
    if (completing) return;
    clearTimeout(holdTimerRef.current);
    clearInterval(progressTimerRef.current);
    setHolding(false);
    setHoldProgress(0);
  };

  return (
    <div className="splash-shell" data-testid="tether-shell">
      <div className="splash-grid" aria-hidden="true" />

      {/* Info trigger */}
      <button
        className="splash-info-btn"
        onClick={() => setInfoOpen(true)}
        data-testid="splash-info-button"
        aria-label="View terms"
      >
        <span className="splash-info-icon">i</span>
      </button>

      {/* Brand */}
      <div className="splash-brand">
        <h1 className="splash-wordmark" data-testid="splash-title">TETHER</h1>
        <div className="splash-rule" />
        <div className="splash-subline" data-testid="splash-subline">
          BROUGHT TO YOU BY THE TETHER COOPERATIVE
        </div>
      </div>

      {/* Hold button */}
      <div className="splash-action">
        <button
          className={`hold-orb ${holding ? "is-holding" : ""} ${completing ? "is-complete" : ""}`}
          onMouseDown={startHold}
          onMouseUp={stopHold}
          onMouseLeave={stopHold}
          onTouchStart={(e) => { e.preventDefault(); startHold(); }}
          onTouchEnd={(e) => { e.preventDefault(); stopHold(); }}
          onTouchCancel={stopHold}
          data-testid="splash-hold-button"
          aria-label="Hold to begin"
        >
          <svg className="hold-orb-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="ring-track" cx="50" cy="50" r="47" />
            <circle
              className="ring-progress"
              cx="50" cy="50" r="47"
              strokeDasharray="295.31"
              strokeDashoffset={295.31 - (295.31 * holdProgress) / 100}
            />
          </svg>
          <span className="hold-orb-label" data-testid="splash-hold-label">
            {completing ? "ENTERING" : holding ? "HOLD" : "HOLD TO BEGIN"}
          </span>
        </button>
        <div className="splash-foot">
          PRESS &amp; HOLD TO PROCEED
        </div>
      </div>

      {/* Info sheet */}
      {infoOpen && (
        <div className="splash-sheet-backdrop" onClick={() => setInfoOpen(false)} data-testid="splash-info-backdrop">
          <div className="splash-sheet" onClick={(e) => e.stopPropagation()} data-testid="splash-info-sheet">
            <div className="splash-sheet-head">
              <span className="splash-sheet-tag">TERMS // 88-B</span>
              <button
                className="splash-sheet-close"
                onClick={() => setInfoOpen(false)}
                data-testid="splash-info-close"
                aria-label="Close"
              >×</button>
            </div>
            <div className="splash-sheet-body">
              <p>The Tether Cooperative provides a single, system-assigned connection at a time. Browsing, swiping, and unilateral selection are not available.</p>
              <p>By proceeding, you consent to the structural determination of your assigned counterpart and the collection of behavioral, biometric, and locational data required to operate the service.</p>
              <p>Compliance is monitored. Non-completion of assigned interaction windows may result in temporary suspension.</p>
              <p className="splash-sheet-dim">v1.0 // SYSTEM DESIGNATION 88-B</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
