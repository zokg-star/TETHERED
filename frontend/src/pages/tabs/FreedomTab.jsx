import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function FreedomTab() {
  const { user, refresh } = useAuth();
  const [data, setData] = useState(null);
  const [upgrading, setUpgrading] = useState(false);

  const load = async () => {
    try { setData(await api.freedom()); } catch {}
  };

  useEffect(() => { load(); }, []);

  const upgrade = async () => {
    if (upgrading) return;
    setUpgrading(true);
    setTimeout(async () => {
      try {
        await api.upgradeApex();
        await refresh();
        await load();
      } catch {}
      setUpgrading(false);
    }, 1400);
  };

  const isApex = data?.is_apex_tier ?? user?.is_apex_tier;

  return (
    <>
      <div className="page-header">
        <div className="page-stage">PREMIUM TIER</div>
        <h1 className="page-title">FREEDOM</h1>
        <p className="page-lede">
          The System assigns. Standard users do not choose. Subscribers to <strong>TETHER APEX</strong> unlock
          the candidate pool — full profiles, distance, scores, and the option to override an assignment.
        </p>
      </div>

      {!isApex && (
        <div className="freedom-cta">
          <div className="freedom-cta-row">
            <div>
              <div className="freedom-cta-eyebrow">APEX</div>
              <div className="freedom-cta-title">CHOOSE YOUR OWN MATCH</div>
            </div>
            <div className="freedom-cta-price">$24/mo</div>
          </div>
          <ul className="freedom-cta-list">
            <li>SEE ALL CANDIDATES IN YOUR SECTOR</li>
            <li>UNLOCK PHOTOS, PROFILES, COMPATIBILITY SCORES</li>
            <li>OVERRIDE SYSTEM ASSIGNMENTS</li>
            <li>ACCESS DECRYPTED PSYCHOLOGICAL VECTORS</li>
          </ul>
          <button
            className="apex-action"
            disabled={upgrading}
            onClick={upgrade}
            data-testid="freedom-upgrade"
            style={{ marginTop: 16 }}
          >
            {upgrading ? "PROCESSING…" : "UPGRADE TO APEX"}
          </button>
        </div>
      )}

      {isApex && (
        <div className="apex-active-banner" style={{ marginTop: 0, marginBottom: 18 }}>
          APEX ACTIVE — FULL CANDIDATE ACCESS
        </div>
      )}

      <div className="page-stage" style={{ marginTop: 22, marginBottom: 10 }}>
        {isApex ? "AVAILABLE CANDIDATES" : "BLURRED PREVIEW · UPGRADE TO REVEAL"}
      </div>

      <div className="candidate-grid">
        {(data?.candidates || []).map((c, idx) => (
          <div className={`candidate ${c.is_unlocked ? "is-unlocked" : ""}`} key={idx} data-testid={`candidate-${c.designation}`}>
            <div className={`candidate-photo ${!c.is_unlocked ? "is-blurred" : ""}`}>
              <div className="candidate-photo-fill" />
              {!c.is_unlocked && <div className="candidate-lock-icon">🔒</div>}
            </div>
            <div className="candidate-meta">
              <div className="candidate-name">
                {c.is_unlocked ? (c.name || `SUBJECT ${c.designation}`) : `SUBJECT ${c.designation}`}
              </div>
              <div className="candidate-row">
                <span>{c.age}y</span>
                <span>{c.distance_km} km</span>
                <span className="candidate-score">{c.compatibility_index}%</span>
              </div>
              {c.is_unlocked && (
                <div className="candidate-extra">{c.occupation} · {c.physical}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
