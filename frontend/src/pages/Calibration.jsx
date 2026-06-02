import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const MODULES = [
  {
    id: "01",
    title: "EMOTIONAL VOLATILITY DEFICIT",
    prompt: "WHEN YOU REALIZE YOUR ASSIGNED ENCOUNTER IS MANIFESTING SIGNS OF EMOTIONAL SECESSION, WHAT IS YOUR CORRECTIVE DISPOSITION?",
    alpha: "IMMEDIATE CONFRONTATION TO RESTORE DATA SYNC",
    beta: "INTERNAL WITHDRAWAL TO CONSERVE ENERGETIC BANDWIDTH",
  },
  {
    id: "02",
    title: "AUTONOMY SUBMISSION",
    prompt: "WHICH SENSATION INDUCES ANXIETY IN YOUR INTERNAL SUBSTRUCTURE?",
    alpha: "UNREGULATED ABSOLUTE FREEDOM WITH NO OVERSEEING LOGIC",
    beta: "COMPULSORY MUTUAL RELIANCE ON AN UNPREDICTABLE BIOLOGICAL SOURCE",
  },
  {
    id: "03",
    title: "COMPLIANCE THRESHOLD",
    prompt: "THE SYSTEM DEMANDS THREE WEEKS OF ABSOLUTE VERBAL ABSTINENCE FROM YOU TO RE-CENTER YOUR APPOINTED NODE. RESOLVE YOUR PATH.",
    alpha: "EXECUTE VERBAL LOCKDOWN IMMEDIATELY",
    beta: "LOG AN ANOMALOUS GRIEVANCE AND ACCEPT SYSTEM REDUCTION",
  },
  {
    id: "04",
    title: "TEMPORAL IMPERMANENCE REALIZATION",
    prompt: "WHEN CONFRONTING AN OBJECTIVELY PERFECT ROMANTIC ARCHITECTURE THAT POSSESSES A FIXED PRE-DETERMINED SHUTDOWN DATE, YOU…",
    alpha: "ACCELERATE COMPASSION TO EXHAUST VALUE EARLY",
    beta: "METICULOUSLY METER EMOTION TO MINIMIZE EXPIRED DISRUPTION",
  },
];

const TIMER_SECONDS = 7;

export default function Calibration() {
  const navigate = useNavigate();
  const { sessionId, update } = useSession();
  const [moduleIdx, setModuleIdx] = useState(0);
  const [responses, setResponses] = useState([]);
  const [seconds, setSeconds] = useState(TIMER_SECONDS);
  const [analyzing, setAnalyzing] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const respondedRef = useRef(false);

  const mod = MODULES[moduleIdx];

  // Per-module countdown
  useEffect(() => {
    respondedRef.current = false;
    setSeconds(TIMER_SECONDS);
    const interval = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(interval);
          if (!respondedRef.current) {
            handleChoice(Math.random() < 0.5 ? "ALPHA" : "BETA", true);
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleIdx]);

  const handleChoice = (trajectory, auto = false) => {
    if (respondedRef.current) return;
    respondedRef.current = true;
    const newResp = [...responses, { module: mod.id, trajectory }];
    setResponses(newResp);
    setAnalyzing(true);

    setTimeout(async () => {
      setAnalyzing(false);
      if (moduleIdx + 1 < MODULES.length) {
        setModuleIdx((i) => i + 1);
      } else {
        setFinalizing(true);
        if (sessionId) {
          await update({
            calibration_responses: newResp,
            system_phase: "HOLD",
          });
        }
        setTimeout(() => {
          setFinalizing(false);
          navigate("/hold");
        }, 2400);
      }
    }, 1800);
  };

  return (
    <Shell phase="CALIBRATION" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div style={{ marginTop: 18 }}>
        <div className="system-mono-small">SYSTEM INTAKE // STAGE {3} OF 5</div>
        <h1 className="system-title" style={{ marginTop: 8 }} data-testid="calibration-title">
          PSYCHOLOGICAL CALIBRATION
        </h1>
        <div className="system-mono-small" style={{ marginTop: 8 }}>
          MODULE {mod.id} OF 04 // {mod.title}
        </div>
      </div>

      <div className={`cal-countdown ${seconds <= 3 ? "urgent" : ""}`} data-testid="calibration-countdown">
        {String(seconds).padStart(2, "0")}
      </div>
      <div className="system-mono-small text-center" style={{ marginTop: -16, marginBottom: 18, fontSize: 9 }}>
        AUTO-SUBMIT ON ZERO
      </div>

      <div style={{
        border: "1px solid var(--system-line)",
        padding: 18,
        background: "#060606",
        marginBottom: 24,
      }} data-testid="calibration-prompt">
        <p className="system-body" style={{ color: "#e5e5e5", textTransform: "uppercase", letterSpacing: 1 }}>
          {mod.prompt}
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <button
          className="tether-btn"
          onClick={() => handleChoice("ALPHA")}
          data-testid="calibration-alpha-button"
          style={{ textAlign: "left", justifyContent: "flex-start", whiteSpace: "normal" }}
        >
          [ TRAJECTORY ALPHA ] {mod.alpha}
        </button>
        <button
          className="tether-btn"
          onClick={() => handleChoice("BETA")}
          data-testid="calibration-beta-button"
          style={{ textAlign: "left", justifyContent: "flex-start", whiteSpace: "normal" }}
        >
          [ TRAJECTORY BETA ] {mod.beta}
        </button>
      </div>

      <div className="flex-grow" />

      <div className="system-mono-small text-center" style={{ marginTop: 22, fontSize: 9, color: "#2a2a2a" }}>
        {moduleIdx + 1} / {MODULES.length} MODULES COMPLETED
      </div>

      {analyzing && (
        <Overlay
          text="SYSTEM ANALYZING BEHAVIORAL TRAJECTORY…"
          variant="neutral"
          testId="calibration-analyzing-overlay"
        />
      )}
      {finalizing && (
        <Overlay
          text="RECORDING PSYCHE SIGNATURE… COMPILING MODEL CRITERIA."
          variant="neutral"
          testId="calibration-finalizing-overlay"
        />
      )}
    </Shell>
  );
}
