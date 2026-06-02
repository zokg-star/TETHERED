import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const SOCIALS = [
  { id: "linkedin", label: "LINKEDIN" },
  { id: "youtube", label: "YOUTUBE" },
  { id: "instagram", label: "INSTAGRAM" },
  { id: "spotify", label: "SPOTIFY" },
  { id: "twitter", label: "TWITTER" },
];

export default function ProfileTab() {
  const { user, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [uploading, setUploading] = useState(false);
  const [connectingPlat, setConnectingPlat] = useState("");
  const fileRef = useRef(null);
  const [showDataSheet, setShowDataSheet] = useState(false);

  const onUpload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      await api.uploadPhoto(f);
      await refresh();
    } catch (err) {
      alert("Upload failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const onDelete = async (id) => {
    await api.deletePhoto(id);
    await refresh();
  };

  const toggleSocial = async (plat) => {
    setConnectingPlat(plat);
    try {
      if (user?.social_connections?.[plat]) await api.socialDisconnect(plat);
      else await api.socialConnect(plat);
      await refresh();
    } finally { setConnectingPlat(""); }
  };

  const doLogout = async () => {
    if (!window.confirm("Sign out?")) return;
    await logout();
    navigate("/login");
  };

  const photos = user?.photos || [];
  const connections = user?.social_connections || {};

  return (
    <>
      <div className="page-header">
        <div className="page-stage">{user?.name?.toUpperCase()}</div>
        <h1 className="page-title">PROFILE</h1>
      </div>

      {/* Account summary */}
      <div className="profile-summary">
        <div className="profile-row">
          <span>EMAIL</span><b>{user?.email}</b>
        </div>
        <div className="profile-row">
          <span>TIER</span><b className={user?.is_apex_tier ? "text-crimson" : ""}>{user?.is_apex_tier ? "APEX" : "STANDARD"}</b>
        </div>
        <div className="profile-row">
          <span>COMPLIANCE</span><b>{user?.compliance_index}%</b>
        </div>
      </div>

      {/* Photos */}
      <div className="dossier-section-label" style={{ marginTop: 22, marginBottom: 10 }}>
        PHOTOS — {photos.length}
      </div>
      <div className="photo-grid">
        {photos.map(p => (
          <div className="photo-slot" key={p.id}>
            <img src={`${process.env.REACT_APP_BACKEND_URL}/api/photos/${p.id}/raw`} alt="" />
            <button className="photo-delete" onClick={() => onDelete(p.id)} data-testid={`photo-delete-${p.id}`}>×</button>
          </div>
        ))}
        <button className="photo-add" onClick={() => fileRef.current?.click()} disabled={uploading} data-testid="photo-add">
          {uploading ? "…" : "+"}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onUpload} style={{ display: "none" }} />
      </div>

      {/* Socials */}
      <div className="dossier-section-label" style={{ marginTop: 26, marginBottom: 6 }}>SOCIAL SIGNALS</div>
      <p className="page-lede" style={{ marginTop: 0, marginBottom: 12, fontSize: 12 }}>
        Connecting your accounts helps the System learn more about you — your taste, rhythms, and patterns. Better data, better matches.
      </p>
      <div className="social-list">
        {SOCIALS.map(s => {
          const c = connections[s.id];
          return (
            <div className={`social-item ${c ? "is-connected" : ""}`} key={s.id}>
              <div className="social-item-row">
                <div>
                  <div className="social-item-label">{s.label}</div>
                  {c && <div className="social-item-meta">{c.data_points.toLocaleString()} DATA POINTS</div>}
                </div>
                <button
                  className={c ? "ghost-action" : "soft-action"}
                  style={{ width: "auto", marginTop: 0, padding: "10px 14px" }}
                  onClick={() => toggleSocial(s.id)}
                  disabled={connectingPlat === s.id}
                  data-testid={`social-toggle-${s.id}`}
                >
                  {connectingPlat === s.id ? "…" : c ? "DISCONNECT" : "CONNECT"}
                </button>
              </div>
              {c && (
                <ul className="social-insights">
                  {c.insights.map((i, idx) => <li key={idx}>{i}</li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Account actions */}
      <div className="dossier-section-label" style={{ marginTop: 26, marginBottom: 10 }}>ACCOUNT</div>
      <div className="profile-actions">
        <button className="soft-action" onClick={() => navigate("/calibration")} data-testid="profile-extend-cal">
          <span className="soft-action-dot" /> ANSWER MORE QUESTIONS
        </button>
        <button className="soft-action" onClick={() => setShowDataSheet(true)} data-testid="profile-data-privacy">
          <span className="soft-action-dot" /> DATA &amp; PRIVACY
        </button>
        <button className="apex-action" onClick={doLogout} data-testid="profile-logout">
          SIGN OUT
        </button>
      </div>

      {showDataSheet && (
        <div className="splash-sheet-backdrop" onClick={() => setShowDataSheet(false)}>
          <div className="splash-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="splash-sheet-head">
              <span className="splash-sheet-tag">DATA &amp; PRIVACY</span>
              <button className="splash-sheet-close" onClick={() => setShowDataSheet(false)}>×</button>
            </div>
            <div className="splash-sheet-body">
              <p>The System collects behavioral, biometric, locational, and social-graph data to operate the matching service.</p>
              <p>Aggregated, anonymized data may be shared with research partners and third parties in accordance with applicable data protection regulations.</p>
              <p>You may request a full data export or deletion at any time by contacting <strong>privacy@tether.coop</strong>.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
