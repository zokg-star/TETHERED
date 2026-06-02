import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

export default function Identity() {
  const navigate = useNavigate();
  const { sessionId, update } = useSession();
  const [name, setName] = useState("");
  const [civil, setCivil] = useState("");
  const [locGranted, setLocGranted] = useState(false);
  const [locError, setLocError] = useState("");
  const [scanning, setScanning] = useState(false);

  const handleLocation = () => {
    setLocError("");
    if (!("geolocation" in navigator)) {
      setLocError("ERROR: THE SYSTEM CANNOT LOCATE YOUR PHYSICAL FLESH. ACCESS DENIED.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => { setLocGranted(true); },
      () => {
        setLocError("ERROR: THE SYSTEM CANNOT LOCATE YOUR PHYSICAL FLESH. ACCESS DENIED.");
        setLocGranted(false);
      },
      { timeout: 8000 }
    );
  };

  const canValidate = name.trim().length >= 2 && civil.trim().length >= 3 && locGranted;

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
    }, 2200);
  };

  return (
    <Shell phase="IDENTITY" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div style={{ marginTop: 22 }}>
        <div className="system-mono-small">// STAGE 2 OF 5</div>
        <h1 className="system-title" style={{ marginTop: 10 }} data-testid="identity-title">
          ABSOLUTE IDENTITY INTAKE
        </h1>
        <p className="system-body" style={{ marginTop: 14 }}>
          SEPARATION FROM CIVIL RECORDS IS FORBIDDEN. ENTER VALID COGNOMENS TO
          RESOLVE BIOMETRIC PURGE.
        </p>
      </div>

      <div style={{ marginTop: 26 }}>
        <label className="system-mono-small">LEGAL DESIGNATION</label>
        <input
          type="text"
          className="tether-input"
          style={{ marginTop: 8 }}
          placeholder="ENTER FULL NAME"
          value={name}
          onChange={(e) => setName(e.target.value)}
          data-testid="identity-input-name"
        />

        <label className="system-mono-small" style={{ marginTop: 14, display: "block" }}>
          CIVIL LEDGER INDEX
        </label>
        <input
          type="text"
          className="tether-input"
          style={{ marginTop: 8 }}
          placeholder="ID / PASSPORT NUMBER"
          value={civil}
          onChange={(e) => setCivil(e.target.value)}
          data-testid="identity-input-civil"
        />

        <button
          className={`tether-btn ${locGranted ? "" : ""}`}
          style={{ marginTop: 16, borderColor: locGranted ? "#fff" : undefined }}
          onClick={handleLocation}
          data-testid="identity-location-button"
        >
          {locGranted ? "[ ✓ LOCATION TRANSMITTED ]" : "[ TRANSMIT LOCATION TO MAINBOARD ]"}
        </button>

        {locError && (
          <div className="system-alert" style={{ marginTop: 12 }} data-testid="identity-location-error">
            {locError}
          </div>
        )}
      </div>

      <div className="flex-grow" />

      <button
        className="tether-btn"
        disabled={!canValidate || scanning}
        onClick={handleValidate}
        data-testid="identity-validate-button"
      >
        {scanning ? "// BIOMETRIC SCAN IN PROGRESS…" : "[ VALIDATE MORTALITY ]"}
      </button>

      {scanning && <Overlay text="SCANNING MORTALITY VECTORS // PURGING CIVIL ANOMALIES…" variant="neutral" testId="identity-scanning-overlay" />}
    </Shell>
  );
}
