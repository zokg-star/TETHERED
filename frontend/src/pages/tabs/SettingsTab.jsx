import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

export default function SettingsTab() {
  const { user, logout, refresh } = useAuth();
  const navigate = useNavigate();

  const doLogout = async () => {
    await logout();
    navigate("/login");
  };

  const resetCalibration = async () => {
    if (!window.confirm("Reset your calibration profile? This deletes all your answers.")) return;
    // Simple bulk delete via existing endpoints
    const answers = await api.getAnswers();
    for (const a of answers) await api.deleteAnswer(a.question_id);
    await refresh();
    alert("Calibration profile reset.");
  };

  return (
    <>
      <div className="page-header">
        <div className="page-stage">CONTROL PANEL</div>
        <h1 className="page-title">SETTINGS</h1>
      </div>

      <div className="settings-section">
        <div className="settings-row">
          <span className="settings-label">ACCOUNT</span>
          <span className="settings-value">{user?.email}</span>
        </div>
        <div className="settings-row">
          <span className="settings-label">PHASE</span>
          <span className="settings-value">{user?.phase}</span>
        </div>
        <div className="settings-row">
          <span className="settings-label">COMPLIANCE INDEX</span>
          <span className="settings-value">{user?.compliance_index}</span>
        </div>
        <div className="settings-row">
          <span className="settings-label">TIER</span>
          <span className="settings-value">{user?.is_apex_tier ? "APEX" : "STANDARD"}</span>
        </div>
      </div>

      <div className="page-stage" style={{ marginTop: 22, marginBottom: 10 }}>ACTIONS</div>
      <button className="soft-action" onClick={resetCalibration} data-testid="settings-reset-cal">
        <span className="soft-action-dot" /> RESET CALIBRATION PROFILE
      </button>
      <button className="soft-action" onClick={() => navigate("/app/profile")} data-testid="settings-edit-profile" style={{ marginTop: 10 }}>
        <span className="soft-action-dot" /> EDIT PROFILE
      </button>

      <div className="page-stage" style={{ marginTop: 22, marginBottom: 10 }}>DATA &amp; PRIVACY</div>
      <div className="settings-disclosure">
        <p>The System collects behavioral, biometric, locational, and social-graph data to operate the matching service.</p>
        <p>Aggregated, anonymized data may be shared with research partners and third parties in accordance with applicable data protection regulations.</p>
        <p>You may request a full data export or deletion at any time by contacting <strong>privacy@tether.coop</strong>.</p>
      </div>

      <button className="apex-action" onClick={doLogout} data-testid="settings-logout" style={{ marginTop: 22 }}>
        SIGN OUT
      </button>
    </>
  );
}
