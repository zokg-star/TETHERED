import React, { useState, useEffect } from "react";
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
  const [match, setMatch] = useState(null);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    (async () => {
      try { setMatch(await api.currentMatch()); }
      catch (e) { setErr("No active assignment."); }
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
      <p className="page-lede">The System has not yet allocated a match. Complete calibration to proceed.</p>
    </div>
  );

  if (!match) return <div className="page-lede" style={{ marginTop: 60, textAlign: "center" }}>RETRIEVING…</div>;

  return (
    <>
      <div className="page-header">
        <div className="page-stage">ACTIVE ASSIGNMENT</div>
        <h1 className="page-title">MATCH</h1>
      </div>

      <div className="clock">
        <div className="clock-label">CONNECTION EXPIRES IN</div>
        <div className="clock-digits">
          <span>{t.d}</span><span className="clock-sep">:</span>
          <span>{t.h}</span><span className="clock-sep">:</span>
          <span>{t.m}</span><span className="clock-sep">:</span>
          <span>{t.s}</span>
        </div>
        <div className="clock-units">DAYS &nbsp; HRS &nbsp; MIN &nbsp; SEC</div>
      </div>

      <div className="match">
        <div className="match-avatar"><div className="match-avatar-glyph" /></div>
        <div className="match-meta">
          <div className="match-name" data-testid="match-name">SUBJECT {match.designation}</div>
          <div className="match-stats">
            <div><span>COMPATIBILITY</span><b>{match.compatibility_index}%</b></div>
            <div><span>STABILITY</span><b>{match.stability_index}</b></div>
            <div><span>RISK</span><b className="text-crimson">{match.risk_level}</b></div>
            <div><span>DISTANCE</span><b>{match.distance_km} km</b></div>
            <div><span>AGE</span><b>{match.age}</b></div>
          </div>
          <div className="match-note">{match.system_note}</div>
        </div>
      </div>

      <div className="match-actions">
        <button className="primary-action" data-testid="match-accept">ACCEPT &amp; SCHEDULE</button>
        <button className="ghost-action" data-testid="match-decline">DECLINE</button>
      </div>
    </>
  );
}
