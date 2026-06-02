import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const STEPS = [
  { id: "center", label: "POSITION YOUR FACE IN THE CIRCLE" },
  { id: "blink", label: "BLINK SLOWLY, TWICE" },
  { id: "turn", label: "TURN YOUR HEAD SLIGHTLY LEFT, THEN RIGHT" },
];

export default function FaceScan() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const videoRef = useRef(null);
  const [streamErr, setStreamErr] = useState("");
  const [stepIdx, setStepIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);

  // Start camera
  useEffect(() => {
    let stream;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (e) {
        setStreamErr("Camera access denied. We will proceed with file-based verification.");
      }
    })();
    return () => { stream?.getTracks().forEach(t => t.stop()); };
  }, []);

  // Advance steps automatically
  useEffect(() => {
    if (result) return;
    const stepDuration = 3000;
    const totalSteps = STEPS.length;
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / (stepDuration * totalSteps)) * 100);
      setProgress(pct);
      setStepIdx(Math.min(totalSteps - 1, Math.floor(elapsed / stepDuration)));
      if (elapsed >= stepDuration * totalSteps) {
        clearInterval(interval);
        verify();
      }
    }, 100);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamErr]);

  const verify = async () => {
    setVerifying(true);
    try {
      const r = await api.faceVerify();
      setResult(r);
      setTimeout(async () => {
        await api.updateMe({ phase: "HOLD" });
        await refresh();
        navigate("/hold");
      }, 1800);
    } catch (e) {
      setResult({ verified: false });
    } finally { setVerifying(false); }
  };

  return (
    <Shell phase="FACE">
      <div className="page-header">
        <div className="page-stage">IDENTITY VERIFICATION</div>
        <h1 className="page-title">FACE SCAN</h1>
        <p className="page-lede">
          We will match your live face against the photos you uploaded. Stay still and follow the prompts.
        </p>
      </div>

      <div className="face-frame">
        <video ref={videoRef} muted playsInline className="face-video" />
        <div className="face-mask">
          <div className="face-mask-ring" />
        </div>
        {!result && (
          <div className="face-prompt" data-testid="face-prompt">
            {STEPS[stepIdx]?.label}
          </div>
        )}
        {result && (
          <div className="face-result">
            <div className={`face-result-tag ${result.verified ? "is-ok" : "is-bad"}`}>
              {result.verified ? "VERIFIED" : "FAILED"}
            </div>
            {result.verified && (
              <div className="face-result-meta">FACE MATCH: {result.match_confidence}%</div>
            )}
          </div>
        )}
      </div>

      {streamErr && <div className="page-foot" style={{ marginTop: 14 }}>{streamErr}</div>}

      <div className="thin-progress" style={{ marginTop: 22 }}>
        <div className="thin-progress-meta">
          <span>SCANNING</span><span>{Math.floor(progress)}%</span>
        </div>
        <div className="thin-progress-bar"><div className="thin-progress-fill" style={{ width: `${progress}%` }} /></div>
      </div>

      <div className="flex-grow" />

      {verifying && !result && <Overlay text="Matching against uploaded photos…" variant="neutral" />}
    </Shell>
  );
}
