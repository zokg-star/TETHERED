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
    days: String(days).padStart(2, "0"),
    hrs: String(hrs).padStart(2, "0"),
    mins: String(mins).padStart(2, "0"),
    secs: String(secs).padStart(2, "0"),
  };
};

const LOCKED_FIELDS = [
  { key: "height_metric", label: "PHYSICAL PROFILE" },
  { key: "financial_generation", label: "FINANCIAL TRAJECTORY" },
  { key: "behavioral_volatility", label: "BEHAVIORAL INDEX" },
];

const APEX_FIELDS = [
  { key: "apex_volatility_vector", label: "VOLATILITY FORECAST" },
  { key: "apex_rejection_pathway", label: "REJECTION PATHWAY" },
  { key: "apex_conflict_forecast", label: "CONFLICT FORECAST" },
];

const stripPrefix = (s = "") => s.replace(/^NODE-ASSIGNEE:\s*/i, "");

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
        <div style={{ marginTop: 60 }} className="page-lede text-center">
          Retrieving connection…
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
      setTimeout(() => setShowApexConfirm(false), 2000);
    }, 1400);
  };

  return (
    <Shell phase="TETHERED" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage">{isApex ? "APEX PROTOCOL" : "ACTIVE CONNECTION"}</div>
        <h1 className="page-title" data-testid="tethered-title">TETHERED</h1>
      </div>

      <div className="clock" data-testid="tethered-expiration-clock">
        <div className="clock-label">CONNECTION EXPIRES IN</div>
        <div className="clock-digits">
          <span>{t.days}</span><span className="clock-sep">:</span>
          <span>{t.hrs}</span><span className="clock-sep">:</span>
          <span>{t.mins}</span><span className="clock-sep">:</span>
          <span>{t.secs}</span>
        </div>
        <div className="clock-units">DAYS &nbsp; HRS &nbsp; MIN &nbsp; SEC</div>
      </div>

      {/* Match card */}
      <div className="match">
        <div className="match-avatar" data-testid="tethered-match-avatar">
          <div className="match-avatar-glyph" />
        </div>
        <div className="match-meta">
          <div className="match-name" data-testid="tethered-match-designation">
            SUBJECT {stripPrefix(match.designation)}
          </div>
          <div className="match-stats">
            <div><span>COMPATIBILITY</span><b>{match.compatibility_index}%</b></div>
            <div><span>STABILITY</span><b>{match.stability_index}</b></div>
            <div><span>RISK</span><b className="text-crimson">{match.risk_level}</b></div>
          </div>
          <div className="match-note">{match.system_note}</div>
        </div>
      </div>

      <div className="vector-section">
        <div className="vector-section-label">
          {isApex ? "DECRYPTED VECTORS" : "RESTRICTED VECTORS"}
        </div>

        {LOCKED_FIELDS.map((f) =>
          isApex ? (
            <div className="vector-row is-revealed" key={f.key} data-testid={`tethered-decrypted-${f.key}`}>
              <span className="vector-label">{f.label}</span>
              <span className="vector-value">{match[f.key]}</span>
            </div>
          ) : (
            <div className="vector-row is-locked" key={f.key} data-testid={`tethered-locked-${f.key}`}>
              <span className="vector-label">{f.label}</span>
              <span className="vector-value vector-value-locked">{match[f.key]}</span>
            </div>
          )
        )}

        {isApex && APEX_FIELDS.map((f) => (
          <div className="vector-row is-revealed" key={f.key} data-testid={`tethered-apex-${f.key}`}>
            <span className="vector-label">{f.label}</span>
            <span className="vector-value">{match[f.key]}</span>
          </div>
        ))}
      </div>

      {!isApex ? (
        <button
          className="apex-action"
          disabled={upgrading}
          onClick={handleUpgrade}
          data-testid="tethered-apex-upgrade-button"
        >
          {upgrading ? "PROCESSING…" : "UPGRADE TO TETHER APEX"}
        </button>
      ) : (
        <div className="apex-active-banner" data-testid="tethered-apex-active-banner">
          APEX ACTIVE — FULL ACCESS GRANTED
        </div>
      )}

      <button
        className="ghost-action"
        onClick={() => { reset(); navigate("/"); }}
        data-testid="tethered-terminate-button"
      >
        END SESSION
      </button>

      {showApexConfirm && (
        <Overlay
          text="Apex access granted."
          variant="neutral"
          testId="tethered-apex-overlay"
        />
      )}
    </Shell>
  );
}
