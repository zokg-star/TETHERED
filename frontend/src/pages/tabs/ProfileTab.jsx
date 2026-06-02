import React, { useEffect, useRef, useState } from "react";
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
  const { user, refresh } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [connectingPlat, setConnectingPlat] = useState("");
  const fileRef = useRef(null);

  const onPickFile = () => fileRef.current?.click();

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
    const connected = user?.social_connections?.[plat];
    try {
      if (connected) await api.socialDisconnect(plat);
      else await api.socialConnect(plat);
      await refresh();
    } finally {
      setConnectingPlat("");
    }
  };

  const photos = user?.photos || [];
  const connections = user?.social_connections || {};

  return (
    <>
      <div className="page-header">
        <div className="page-stage">YOUR RECORD</div>
        <h1 className="page-title">PROFILE</h1>
        <p className="page-lede">
          Add photos, connect external accounts, and supply additional data. More signal yields better assignments.
        </p>
      </div>

      <div className="page-stage" style={{ marginTop: 18, marginBottom: 10 }}>PHOTOS — {photos.length}</div>
      <div className="photo-grid">
        {photos.map(p => (
          <div className="photo-slot" key={p.id}>
            <img src={`${process.env.REACT_APP_BACKEND_URL}/api/photos/${p.id}/raw`} alt="" />
            <button className="photo-delete" onClick={() => onDelete(p.id)} data-testid={`photo-delete-${p.id}`}>×</button>
          </div>
        ))}
        <button className="photo-add" onClick={onPickFile} disabled={uploading} data-testid="photo-add">
          {uploading ? "…" : "+"}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onUpload} style={{ display: "none" }} data-testid="photo-input" />
      </div>

      <div className="page-stage" style={{ marginTop: 28, marginBottom: 10 }}>SOCIAL SIGNALS</div>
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

      <div className="page-stage" style={{ marginTop: 28, marginBottom: 10 }}>ADDITIONAL CALIBRATION</div>
      <button
        className="soft-action"
        onClick={() => window.location.assign("/calibration")}
        data-testid="profile-extend-calibration"
      >
        <span className="soft-action-dot" />
        ANSWER MORE QUESTIONS
      </button>
    </>
  );
}
