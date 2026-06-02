import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

export default function Identity() {
  const navigate = useNavigate();
  const { sessionId, update } = useSession();
  const [name, setName] = useState("");
  const [civil, setCivil] = useState("");
  const [locConfirmed, setLocConfirmed] = useState(false);
  const [locNote, setLocNote] = useState("");
  const [scanning, setScanning] = useState(false);

  // Soft location confirm: tries browser geolocation but always allows progress.
  // Real GPS gating happens later in the verified-date flow (post-MVP).
  const handleLocation = () => {
    if (locConfirmed) return;
    setLocNote("");
    if (!("geolocation" in navigator)) {
      setLocConfirmed(true);
      setLocNote("LOCATION SERVICES UNAVAILABLE — CONTINUING.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocConfirmed(true);
        setLocNote("");
      },
      () => {
        // User denied — still allow progression for the demo
        setLocConfirmed(true);
        setLocNote("LOCATION NOT SHARED — CONTINUING.");
      },
      { timeout: 6000 }
    );
  };

  const canValidate = name.trim().length >= 2 && civil.trim().length >= 3 && locConfirmed;

  const handleValidate = async () => {
    if (!canValidate || !sessionId) return;
    setScanning(true);
    await update({
      legal_designation: name.trim(),
      civil_ledger_index: civil.trim(),
      location_granted: true,
      system_phase: "CALIBRATION",
    });
    setTimeout(() => {
      setScanning(false);
      navigate("/calibration");
    }, 1800);
  };

  return (
    <Shell phase="IDENTITY" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage">STAGE 02 / 05</div>
        <h1 className="page-title" data-testid="identity-title">IDENTITY</h1>
        <p className="page-lede">
          Verification is required before assignment. Provide your credentials to continue.
        </p>
      </div>

      <div className="form-stack">
        <div className="field">
          <label className="field-label">FULL NAME</label>
          <input
            type="text"
            className="field-input"
            placeholder="Enter full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="identity-input-name"
          />
        </div>

        <div className="field">
          <label className="field-label">GOVERNMENT ID</label>
          <input
            type="text"
            className="field-input"
            placeholder="ID or passport number"
            value={civil}
            onChange={(e) => setCivil(e.target.value)}
            data-testid="identity-input-civil"
          />
        </div>

        <div className="field">
          <label className="field-label">LOCATION ACCESS</label>
          <button
            className={`soft-action ${locConfirmed ? "is-confirmed" : ""}`}
            onClick={handleLocation}
            data-testid="identity-location-button"
          >
            <span className="soft-action-dot" />
            <span>{locConfirmed ? "LOCATION CONFIRMED" : "ENABLE LOCATION"}</span>
          </button>
          {locNote && (
            <div className="field-note" data-testid="identity-location-error">{locNote}</div>
          )}
        </div>
      </div>

      <div className="flex-grow" />

      <button
        className="primary-action"
        disabled={!canValidate || scanning}
        onClick={handleValidate}
        data-testid="identity-validate-button"
      >
        {scanning ? "VERIFYING…" : "CONTINUE"}
      </button>

      {scanning && <Overlay text="VERIFYING IDENTITY…" variant="neutral" testId="identity-scanning-overlay" />}
    </Shell>
  );
}
