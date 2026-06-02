import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function MessagesTab() {
  const { user } = useAuth();
  const [match, setMatch] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try { setMatch(await api.currentMatch()); }
      catch { setErr("No active dossier."); }
    })();
  }, []);

  const isApex = !!user?.is_apex_tier;

  if (err) return <div className="page-lede" style={{ marginTop: 60, textAlign: "center" }}>{err}</div>;
  if (!match) return <div className="page-lede" style={{ marginTop: 60, textAlign: "center" }}>LOADING DOSSIER…</div>;

  return (
    <>
      <div className="page-header">
        <div className="page-stage">SYSTEM-GENERATED DOSSIER</div>
        <h1 className="page-title">DOSSIER</h1>
        <p className="page-lede">
          The System's psychological profile of your assigned counterpart. Updates as new behavioral data is observed.
        </p>
      </div>

      <div className="dossier-name" data-testid="dossier-name">SUBJECT {match.designation}</div>

      <div className="dossier-section">
        <div className="dossier-section-label">CORE METRICS</div>
        <div className="vector-row"><span className="vector-label">COMPATIBILITY</span><span className="vector-value">{match.compatibility_index}%</span></div>
        <div className="vector-row"><span className="vector-label">STABILITY</span><span className="vector-value">{match.stability_index}</span></div>
        <div className="vector-row"><span className="vector-label">RISK</span><span className="vector-value text-crimson">{match.risk_level}</span></div>
        <div className="vector-row"><span className="vector-label">AGE</span><span className="vector-value">{match.age}</span></div>
        <div className="vector-row"><span className="vector-label">DISTANCE</span><span className="vector-value">{match.distance_km} km</span></div>
      </div>

      <div className="dossier-section">
        <div className="dossier-section-label">IDENTIFIERS</div>
        <div className="vector-row"><span className="vector-label">OCCUPATION</span><span className="vector-value">{match.occupation}</span></div>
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
        <div className="dossier-section-label">{isApex ? "APEX VECTORS" : "RESTRICTED VECTORS"}</div>
        {["apex_volatility", "apex_rejection", "apex_conflict"].map((k) => (
          <div className="vector-row" key={k}>
            <span className="vector-label">{k.replace("apex_", "").toUpperCase()}</span>
            <span className={`vector-value ${isApex ? "" : "vector-value-locked"}`}>{match[k]}</span>
          </div>
        ))}
        {!isApex && (
          <div className="page-foot" style={{ textAlign: "left", marginTop: 12 }}>
            UPGRADE TO APEX IN <span style={{ color: "#fff" }}>FREEDOM</span> TAB TO DECRYPT.
          </div>
        )}
      </div>
    </>
  );
}
