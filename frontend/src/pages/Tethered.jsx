import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const formatRemaining = (ms) => {
  if (ms < 0) ms = 0;
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return {
    days: String(days).padStart(3, "0"),
    hrs: String(hrs).padStart(2, "0"),
    mins: String(mins).padStart(2, "0"),
    secs: String(secs).padStart(2, "0"),
  };
};

const LOCKED_FIELDS = [
  { key: "height_metric", label: "HEIGHT METRICS" },
  { key: "financial_generation", label: "FINANCIAL GENERATION" },
  { key: "behavioral_volatility", label: "BEHAVIORAL VOLATILITY" },
];

const APEX_FIELDS = [
  { key: "apex_volatility_vector", label: "VOLATILITY VECTOR" },
  { key: "apex_rejection_pathway", label: "REJECTION PATHWAY" },
  { key: "apex_conflict_forecast", label: "CONFLICT FORECAST" },
];

export default function Tethered() {
  const navigate = useNavigate();
  const { sessionId, session, match, upgradeApex, reset } = useSession();
  const [now, setNow] = useState(Date.now());
  const [upgrading, setUpgrading] = useState(false);
  const [showApexConfirm, setShowApexConfirm] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!session || !match) {
    return (
      <Shell phase="TETHERED">
        <div style={{ marginTop: 60 }} className="system-body text-center">
          // RETRIEVING TETHER ROW…
        </div>
      </Shell>
    );
  }

  const expireMs = session.expiration_timestamp
    ? new Date(session.expiration_timestamp).getTime() - now
    : 0;
  const t = formatRemaining(expireMs);
  const isApex = !!session.is_apex_tier;

  const handleUpgrade = async () => {
    if (upgrading || isApex) return;
    setUpgrading(true);
    setTimeout(async () => {
      await upgradeApex();
      setUpgrading(false);
      setShowApexConfirm(true);
      setTimeout(() => setShowApexConfirm(false), 2200);
    }, 1400);
  };

  return (
    <Shell phase="TETHERED" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div style={{ marginTop: 14 }}>
        <div className="system-mono-small">
          {isApex
            ? "// APEX PROTOCOL // RE-CALIBRATING SYSTEM BIAS"
            : "TETHER CORPORATION // PROPERTY OF THE SYSTEM"}
        </div>
        <h1 className="system-title" style={{ marginTop: 8 }} data-testid="tethered-title">
          THE TETHERED HUB
        </h1>
        <p className="system-alert" style={{ marginTop: 10, fontSize: 10 }}>
          THE NODE IS LOCKED. RECOURSE EXPIRES IN:
        </p>
      </div>

      <div className="expiration-clock" data-testid="tethered-expiration-clock">
        <div className="clock-label">RELATIONSHIP EXPIRATION TIMELINE</div>
        <div className="clock-digits">
          {t.days} : {t.hrs} : {t.mins} : {t.secs}
        </div>
        <div className="clock-label" style={{ marginTop: 6, color: "#553" }}>
          DAYS // HOURS // MINUTES // SECONDS
        </div>
      </div>

      {/* Match card */}
      <div style={{ border: "1px solid var(--system-line)", padding: 14, background: "#040404" }}>
        <div className="system-mono-small" style={{ fontSize: 9 }}>ASSIGNED CANDIDATE</div>
        <div style={{ display: "flex", gap: 14, alignItems: "stretch", marginTop: 10 }}>
          <div style={{ width: 100, flexShrink: 0 }}>
            <div className="node-avatar" data-testid="tethered-match-avatar">
              <div className="corner tl" /><div className="corner tr" />
              <div className="corner bl" /><div className="corner br" />
              <div className="silhouette" />
            </div>
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1 }} data-testid="tethered-match-designation">
              {match.designation}
            </div>
            <div style={{ fontSize: 10, color: "#888", marginTop: 6, letterSpacing: 1 }}>
              COMPATIBILITY: <span className="text-white">{match.compatibility_index}%</span>
            </div>
            <div style={{ fontSize: 10, color: "#888", marginTop: 4, letterSpacing: 1 }}>
              STABILITY: <span className="text-white">{match.stability_index}</span>
            </div>
            <div style={{ fontSize: 10, color: "#888", marginTop: 4, letterSpacing: 1 }}>
              RISK: <span className="text-crimson">{match.risk_level}</span>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 12, fontSize: 10, color: "#aaa", lineHeight: 1.7, letterSpacing: 0.5 }}>
          // SYSTEM NOTE: {match.system_note}
        </div>
      </div>

      {/* Locked / Decrypted fields */}
      <div style={{ marginTop: 18 }}>
        <div className="system-mono-small" style={{ marginBottom: 8 }}>
          {isApex ? "DECRYPTED VECTORS // APEX TIER" : "STANDARD TIER // ENCRYPTED VECTORS"}
        </div>

        {LOCKED_FIELDS.map((f) =>
          isApex ? (
            <div className="decrypted-field" key={f.key} data-testid={`tethered-decrypted-${f.key}`}>
              <span className="label">{f.label}</span>
              <span className="value">{match[f.key]}</span>
            </div>
          ) : (
            <div className="paywall-locked" key={f.key} data-testid={`tethered-locked-${f.key}`}>
              <span className="label">{f.label}</span>
              <span className="value">[ LOCKED ]</span>
            </div>
          )
        )}

        {isApex && APEX_FIELDS.map((f) => (
          <div className="decrypted-field" key={f.key} data-testid={`tethered-apex-${f.key}`}>
            <span className="label">{f.label}</span>
            <span className="value">{match[f.key]}</span>
          </div>
        ))}
      </div>

      {!isApex ? (
        <button
          className="tether-btn apex-btn"
          style={{ marginTop: 22 }}
          disabled={upgrading}
          onClick={handleUpgrade}
          data-testid="tethered-apex-upgrade-button"
        >
          {upgrading
            ? "// SUBVERTING SYSTEM BIAS…"
            : "[ UPGRADE TO TETHER APEX // MANIPULATE THE SYSTEM ]"}
        </button>
      ) : (
        <div
          style={{
            marginTop: 22,
            padding: 14,
            border: "1px solid var(--system-warning-crimson)",
            color: "var(--system-warning-crimson)",
            textAlign: "center",
            fontSize: 10,
            letterSpacing: 2,
            background: "#0a0202",
          }}
          data-testid="tethered-apex-active-banner"
        >
          // APEX DECRYPTION ACTIVE // ALL VECTOR SHIELDING PURGED
        </div>
      )}

      <button
        className="tether-btn tether-btn-ghost"
        style={{ marginTop: 14 }}
        onClick={() => { reset(); navigate("/"); }}
        data-testid="tethered-terminate-button"
      >
        [ TERMINATE SESSION // PURGE NODE ]
      </button>

      {showApexConfirm && (
        <Overlay
          text="APEX PROTOCOL UNLOCKED. THE SYSTEM HAS GRANTED ACCESS TO DEEP PSYCHOLOGICAL VOLATILITY FORECASTING."
          variant="neutral"
          testId="tethered-apex-overlay"
        />
      )}
    </Shell>
  );
}
