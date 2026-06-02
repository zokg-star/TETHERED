import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const MIN_PHOTOS = 2;

export default function PhotoStep() {
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef(null);

  const photos = user?.photos || [];

  const onUpload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setErr("");
    setUploading(true);
    try {
      await api.uploadPhoto(f);
      await refresh();
    } catch (er) {
      setErr(er.response?.data?.detail || er.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const onDelete = async (id) => {
    await api.deletePhoto(id);
    await refresh();
  };

  const proceed = async () => {
    if (photos.length < MIN_PHOTOS) return;
    setFinalizing(true);
    await api.updateMe({ phase: "FACE", onboarding: { photos_done: true } });
    await refresh();
    navigate("/face-scan");
  };

  return (
    <Shell phase="PHOTOS">
      <div className="page-header">
        <div className="page-stage">REQUIRED · MIN {MIN_PHOTOS} PHOTOS</div>
        <h1 className="page-title">PHOTOS</h1>
        <p className="page-lede">
          Upload at least {MIN_PHOTOS} clear photos of yourself. Your face must be clearly visible. These will be used for identity verification.
        </p>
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

      {err && <div className="auth-error" style={{ marginTop: 14 }}>{err}</div>}

      <div className="flex-grow" />

      <div className="page-foot" style={{ marginBottom: 10 }}>
        {photos.length}/{MIN_PHOTOS} UPLOADED
      </div>

      <button
        className="primary-action"
        onClick={proceed}
        disabled={photos.length < MIN_PHOTOS || finalizing}
        data-testid="photos-continue"
      >
        {finalizing ? "…" : "CONTINUE TO VERIFICATION"}
      </button>

      {finalizing && <Overlay text="Saving photos…" variant="neutral" />}
    </Shell>
  );
}
