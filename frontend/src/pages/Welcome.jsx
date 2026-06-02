import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

export default function Welcome() {
  const navigate = useNavigate();
  const { refresh } = useAuth();

  const requestLocation = () => {
    // Soft request — proceed regardless
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(() => {}, () => {}, { timeout: 5000 });
    }
  };

  const proceed = async () => {
    requestLocation();
    try { await api.updateMe({ phase: "PREFERENCES" }); } catch {}
    await refresh();
    navigate("/preferences");
  };

  return (
    <div className="welcome-shell">
      <div className="welcome-content">
        <div className="welcome-tag">ENROLLMENT BRIEFING</div>
        <h1 className="welcome-title">WELCOME TO TETHER</h1>
        <p className="welcome-lede">
          Tether is a system-governed matching service. The System assigns. You do not swipe.
          You do not browse. You do not pre-select. The System decides.
        </p>

        <div className="welcome-rules">
          <div className="welcome-rule">
            <div className="welcome-rule-num">01</div>
            <div className="welcome-rule-body">
              <div className="welcome-rule-title">CALIBRATION</div>
              <div className="welcome-rule-text">
                You will complete an open-ended psychological intake. There is no timer.
                Answer honestly — the model improves with truth, not speed.
              </div>
            </div>
          </div>
          <div className="welcome-rule">
            <div className="welcome-rule-num">02</div>
            <div className="welcome-rule-body">
              <div className="welcome-rule-title">ASSIGNMENT</div>
              <div className="welcome-rule-text">
                The System processes your profile against compatible candidates and assigns one match.
                You may accept or decline.
              </div>
            </div>
          </div>
          <div className="welcome-rule">
            <div className="welcome-rule-num">03</div>
            <div className="welcome-rule-body">
              <div className="welcome-rule-title">VERIFICATION</div>
              <div className="welcome-rule-text">
                Real-world dates are GPS-verified. A required interaction window must be met.
                Non-completion results in temporary suspension.
              </div>
            </div>
          </div>
          <div className="welcome-rule">
            <div className="welcome-rule-num">04</div>
            <div className="welcome-rule-body">
              <div className="welcome-rule-title">THE SYSTEM</div>
              <div className="welcome-rule-text">
                An AI advisor is available at all times. Speak to it about your day,
                your match, or anything. It learns from you to improve future assignments.
              </div>
            </div>
          </div>
        </div>

        <div className="welcome-warning">
          <strong>NOTE:</strong> Repeated non-compliance, dishonest answers, or off-platform contact
          attempts will reduce your compliance index and may result in account suspension.
        </div>

        <button
          className="primary-action"
          onClick={proceed}
          data-testid="welcome-continue"
          style={{ marginTop: 28 }}
        >
          I UNDERSTAND — BEGIN CALIBRATION
        </button>
        <div className="welcome-foot">
          BY CONTINUING YOU AGREE TO SHARE LOCATION, BEHAVIORAL, AND SOCIAL DATA WITH THE SYSTEM.
        </div>
      </div>
    </div>
  );
}
