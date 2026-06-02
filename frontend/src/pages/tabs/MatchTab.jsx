import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const fmt = (ms) => {
  if (ms < 0) ms = 0;
  const t = Math.floor(ms / 1000);
  return {
    d: String(Math.floor(t / 86400)).padStart(2, "0"),
    h: String(Math.floor((t % 86400) / 3600)).padStart(2, "0"),
    m: String(Math.floor((t % 3600) / 60)).padStart(2, "0"),
    s: String(t % 60).padStart(2, "0"),
  };
};

export default function MatchTab() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [match, setMatch] = useState(null);
  const [freedom, setFreedom] = useState(null);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(Date.now());
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    (async () => {
      try { setMatch(await api.currentMatch()); }
      catch { setErr("No active assignment."); }
      try { setFreedom(await api.freedom()); } catch {}
    })();
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const expireMs = user?.expiration_timestamp
    ? new Date(user.expiration_timestamp).getTime() - now : 0;
  const t = fmt(expireMs);

  if (err) return (
    <div className="page-header">
      <div className="page-stage">NO ASSIGNMENT</div>
      <h1 className="page-title">PENDING</h1>
      <p className="page-lede">The System has not yet allocated a match.</p>
    </div>
  );

  if (!match) return <div className="page-lede" style={{ marginTop: 60, textAlign: "center" }}>RETRIEVING…</div>;

  const photos = match.photos || [];
  const others = freedom?.candidates?.filter(c => c.designation !== match.designation).slice(0, 3) || [];

  return (
    <>
      <div className="page-header">
        <div className="page-stage">ACTIVE ASSIGNMENT</div>
        <h1 className="page-title">MATCH</h1>
      </div>

      {/* Photo carousel */}
      {photos.length > 0 && (
        <div className="match-photos">
          <div className="match-photo-frame">
            <img
              src={photos[photoIdx]}
              alt=""
              data-testid="match-photo"
              onError={(e) => { e.target.style.opacity = 0.2; }}
            />
            {photos.length > 1 && (
              <>
                <button className="match-photo-nav prev" onClick={() => setPhotoIdx(i => (i - 1 + photos.length) % photos.length)} aria-label="prev" data-testid="match-photo-prev">‹</button>
                <button className="match-photo-nav next" onClick={() => setPhotoIdx(i => (i + 1) % photos.length)} aria-label="next" data-testid="match-photo-next">›</button>
                <div className="match-photo-dots">
                  {photos.map((_, i) => (
                    <span key={i} className={`match-photo-dot ${i === photoIdx ? "is-active" : ""}`} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Identity row */}
      <div className="match-id-row">
        <div>
          <div className="match-id-name" data-testid="match-name">SUBJECT {match.designation}</div>
          <div className="match-id-sub">{match.occupation} · {match.age} · {match.distance_km} km away</div>
        </div>
        <div className="match-id-score">
          <div className="match-id-score-val">{match.compatibility_index}%</div>
          <div className="match-id-score-lbl">MATCH</div>
        </div>
      </div>

      {/* Countdown */}
      <div className="clock clock-slim">
        <div className="clock-label">CONNECTION EXPIRES IN</div>
        <div className="clock-digits">
          <span>{t.d}</span><span className="clock-sep">:</span>
          <span>{t.h}</span><span className="clock-sep">:</span>
          <span>{t.m}</span><span className="clock-sep">:</span>
          <span>{t.s}</span>
        </div>
        <div className="clock-units">D &nbsp; H &nbsp; M &nbsp; S</div>
      </div>

      {/* Full report — visible to all */}
      <div className="dossier-section">
        <div className="dossier-section-label">REPORT</div>
        <div className="vector-row"><span className="vector-label">COMPATIBILITY</span><span className="vector-value">{match.compatibility_index}%</span></div>
        <div className="vector-row"><span className="vector-label">STABILITY</span><span className="vector-value">{match.stability_index}</span></div>
        <div className="vector-row"><span className="vector-label">RISK</span><span className="vector-value text-crimson">{match.risk_level}</span></div>
        <div className="vector-row"><span className="vector-label">EDUCATION</span><span className="vector-value">{match.education}</span></div>
        <div className="vector-row"><span className="vector-label">PHYSICAL</span><span className="vector-value">{match.physical}</span></div>
      </div>

      <div className="dossier-section">
        <div className="dossier-section-label">PATTERNS</div>
        <div className="dossier-block">
          <div className="dossier-block-label">LIKES</div>
          <div className="dossier-block-text">{match.likes?.join(" · ")}</div>
        </div>
        <div className="dossier-block">
          <div className="dossier-block-label">DISLIKES</div>
          <div className="dossier-block-text">{match.dislikes?.join(" · ")}</div>
        </div>
      </div>

      <div className="dossier-section">
        <div className="dossier-section-label">SYSTEM NOTE</div>
        <p className="dossier-note">{match.system_note}</p>
      </div>

      <div className="dossier-section">
        <div className="dossier-section-label">{user?.is_apex_tier ? "DEEP VECTORS" : "DEEP VECTORS · APEX"}</div>
        {["apex_volatility", "apex_rejection", "apex_conflict"].map((k) => (
          <div className="vector-row" key={k}>
            <span className="vector-label">{k.replace("apex_", "").toUpperCase()}</span>
            <span className={`vector-value ${user?.is_apex_tier ? "" : "vector-value-locked"}`}>
              {match[k]}
            </span>
          </div>
        ))}
      </div>

      <div className="match-actions">
        <button className="primary-action" data-testid="match-accept">ACCEPT &amp; SCHEDULE</button>
        <button className="ghost-action" data-testid="match-decline">DECLINE</button>
      </div>

      {/* APEX preview: 3 nearby subjects */}
      {!user?.is_apex_tier && others.length > 0 && (
        <>
          <div className="apex-tease-divider">3 OTHER SUBJECTS NEAR YOU</div>
          <div className="apex-tease-row">
            {others.map((c, i) => (
              <div className="apex-tease-card" key={i} data-testid={`apex-tease-${c.designation}`}>
                <div className="apex-tease-photo">
                  <div className="apex-tease-photo-fill" style={c.photo ? { backgroundImage: `url(${c.photo})` } : {}} />
                  <div className="apex-tease-lock">🔒</div>
                </div>
                <div className="apex-tease-meta">
                  <span>{c.age}y</span>
                  <span>{c.distance_km} km</span>
                  <span className="apex-tease-score">{c.compatibility_index}%</span>
                </div>
              </div>
            ))}
          </div>
          <button
            className="apex-action"
            style={{ marginTop: 14 }}
            onClick={() => navigate("/app/apex")}
            data-testid="match-apex-cta"
          >
            UNLOCK WITH APEX
          </button>
        </>
      )}
    </>
  );
}
