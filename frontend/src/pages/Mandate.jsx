import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

export default function Mandate() {
  const navigate = useNavigate();
  const { initialize } = useSession();
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleBegin = async () => {
    if (!accepted || submitting) return;
    setSubmitting(true);
    try {
      await initialize();
      navigate("/identity");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Shell phase="ACCORD">
      <div style={{ marginTop: 30, marginBottom: 22 }}>
        <div className="system-mono-small" data-testid="mandate-designation">SYSTEM DESIGNATION 88-B</div>
        <h1 className="system-title" style={{ marginTop: 8 }} data-testid="mandate-title">TETHER.</h1>
        <div className="system-mono-small text-crimson" style={{ marginTop: 6 }}>
          THE TETHER COOPERATIVE
        </div>
      </div>

      <div className="mandate-line" data-testid="mandate-pulse-line" />

      <div style={{ marginTop: 40 }}>
        <p className="system-body" data-testid="mandate-inscription">
          BY ENTERING THIS RECOURSE, YOU ACCEDE TO CONTROL. SELECTION IS FLUTTERING
          AND HUMAN CHOICE IS PROVEN INEFFICIENT.
        </p>
        <p className="system-body" style={{ marginTop: 12 }}>
          THE SYSTEM ASSIGNS. THE SYSTEM PRESERVES. THE SYSTEM ENFORCES HARMONY.
        </p>
        <p className="system-alert" style={{ marginTop: 18 }}>
          ISOLATION IS INEFFICIENT. TRUE HARMONY REQUIRES STRUCTURAL SUBMISSION.
        </p>
      </div>

      <div className="flex-grow" />

      <div
        className="mandate-checkbox"
        onClick={() => setAccepted((v) => !v)}
        data-testid="mandate-accord-checkbox"
        role="checkbox"
        aria-checked={accepted}
      >
        <div className="box">{accepted ? "X" : ""}</div>
        <div style={{ fontSize: 10, lineHeight: 1.7, color: "#999", letterSpacing: 1 }}>
          I SURRENDER MY DIAGNOSTIC PERSONAL METRICS TO THE STRUCTURAL DETERMINATION
          OF THE SYSTEM. I ACCEPT MY ASSIGNED COUNTERWEIGHT.
        </div>
      </div>

      <button
        className="tether-btn"
        style={{ marginTop: 18 }}
        disabled={!accepted || submitting}
        onClick={handleBegin}
        data-testid="mandate-begin-button"
      >
        {submitting ? "INITIALIZING…" : "[ BEGIN INTERACTION ]"}
      </button>

      <div className="system-mono-small text-center" style={{ marginTop: 14, fontSize: 9, color: "#2a2a2a" }}>
        REFUSAL TERMINATES SESSION
      </div>
    </Shell>
  );
}
