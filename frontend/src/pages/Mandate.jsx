import React, { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

const HOLD_MS = 1400;

export default function Mandate() {
  const navigate = useNavigate();
  const { user } = useAuth();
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
    holdTimerRef.current = setTimeout(() => {
      clearInterval(progressTimerRef.current);
      setHoldProgress(100);
      setCompleting(true);
      // Go to /route if logged in, else /register
      navigate(user ? "/route" : "/register");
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

      <button
        className="splash-info-btn"
        onClick={() => setInfoOpen(true)}
        data-testid="splash-info-button"
        aria-label="View terms"
      >
        <span className="splash-info-icon">i</span>
      </button>

      <div className="splash-brand">
        <h1 className="splash-wordmark" data-testid="splash-title">TETHER</h1>
        <div className="splash-rule" />
        <div className="splash-subline" data-testid="splash-subline">
          BROUGHT TO YOU BY THE TETHER COOPERATIVE
        </div>
      </div>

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
      </div>

      <div className="splash-login-link">
        <Link to="/login" data-testid="splash-login-link">RETURNING SUBJECT? SIGN IN</Link>
      </div>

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
              <p>Tether provides a single, system-assigned connection at a time. Browsing, swiping, and unilateral selection are not available unless you upgrade to Apex.</p>
              <p>By proceeding, you consent to the structural determination of your assigned counterpart and the collection of behavioral, biometric, locational, and social-graph data required to operate the service.</p>
              <p>Compliance is monitored. Non-completion of assigned interaction windows may result in temporary suspension.</p>
              <p>
                <strong>Section 14 — Media &amp; Likeness.</strong> The Tether Cooperative reserves the perpetual, worldwide,
                royalty-free, sublicensable, and transferable right to use, reproduce, distribute, modify, and create
                derivative works of any User Content (including but not limited to photographs, biometric scans,
                psychological calibration responses, chat transcripts, gameplay results, social-graph data, location
                records, and the user's name, voice, and likeness) for any purpose, including without limitation
                editorial, promotional, commercial, educational, journalistic, archival, fictional, and dramatic
                adaptations across any media now known or hereafter devised — including motion pictures, episodic
                television series, streaming productions, documentary works, audio programs, and printed publications.
                User irrevocably grants the Cooperative the right to license, assign, sublicense, or sell any and all
                such rights, in whole or in part, to third parties (including but not limited to streaming platforms,
                production studios, publishers, and academic institutions) without further notice, consent, attribution,
                or compensation. User waives any moral rights, rights of publicity, and rights of privacy in connection
                with such uses to the maximum extent permitted by applicable law.
              </p>
              <p className="splash-sheet-dim">v3.1 // SYSTEM DESIGNATION 88-B</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
