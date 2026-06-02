import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { useSession } from "@/context/SessionContext";

const MODULES = [
  {
    id: "01",
    title: "EMOTIONAL RESPONSE",
    prompt: "When someone you're close to begins to withdraw emotionally, what is your first response?",
    alpha: "Address it directly and seek clarity.",
    beta: "Give them space and observe.",
  },
  {
    id: "02",
    title: "AUTONOMY",
    prompt: "Which idea is more uncomfortable to you?",
    alpha: "Total independence with no shared accountability.",
    beta: "Deep mutual reliance on another person.",
  },
  {
    id: "03",
    title: "CONFLICT THRESHOLD",
    prompt: "A partner asks for three weeks of silence to reset the relationship. You…",
    alpha: "Accept and honor the silence.",
    beta: "Reject the terms and renegotiate.",
  },
  {
    id: "04",
    title: "TIME HORIZON",
    prompt: "A relationship is excellent but has a known, fixed end date. You tend to…",
    alpha: "Invest fully and accept the loss.",
    beta: "Pace yourself to minimize disruption.",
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

  useEffect(() => {
    respondedRef.current = false;
    setSeconds(TIMER_SECONDS);
    const interval = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(interval);
          if (!respondedRef.current) {
            handleChoice(Math.random() < 0.5 ? "ALPHA" : "BETA");
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleIdx]);

  const handleChoice = (trajectory) => {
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
        }, 2200);
      }
    }, 1600);
  };

  return (
    <Shell phase="CALIBRATION" sessionShort={sessionId?.slice(0, 6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage">STAGE 03 / 05 — MODULE {mod.id} OF 04</div>
        <h1 className="page-title" data-testid="calibration-title">{mod.title}</h1>
      </div>

      <div className="cal-meta">
        <div className="cal-meta-row">
          <span>RESPONSE WINDOW</span>
          <span
            className={`cal-meta-value ${seconds <= 3 ? "is-urgent" : ""}`}
            data-testid="calibration-countdown"
          >{String(seconds).padStart(2, "0")}s</span>
        </div>
        <div className="cal-meta-bar">
          <div
            className={`cal-meta-bar-fill ${seconds <= 3 ? "is-urgent" : ""}`}
            style={{ width: `${(seconds / TIMER_SECONDS) * 100}%` }}
          />
        </div>
      </div>

      <div className="cal-prompt" data-testid="calibration-prompt">
        {mod.prompt}
      </div>

      <div className="cal-options">
        <button
          className="cal-option"
          onClick={() => handleChoice("ALPHA")}
          data-testid="calibration-alpha-button"
        >
          <span className="cal-option-key">A</span>
          <span className="cal-option-text">{mod.alpha}</span>
        </button>
        <button
          className="cal-option"
          onClick={() => handleChoice("BETA")}
          data-testid="calibration-beta-button"
        >
          <span className="cal-option-key">B</span>
          <span className="cal-option-text">{mod.beta}</span>
        </button>
      </div>

      <div className="flex-grow" />

      <div className="page-foot">
        {moduleIdx + 1} / {MODULES.length} MODULES COMPLETE
      </div>

      {analyzing && (
        <Overlay
          text="ANALYZING RESPONSE…"
          variant="neutral"
          testId="calibration-analyzing-overlay"
        />
      )}
      {finalizing && (
        <Overlay
          text="COMPILING PROFILE…"
          variant="neutral"
          testId="calibration-finalizing-overlay"
        />
      )}
    </Shell>
  );
}
