import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const MIN_QUESTIONS = 5;

export default function Calibration() {
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const [current, setCurrent] = useState(null);
  const [answer, setAnswer] = useState("");
  const [history, setHistory] = useState([]);
  const [loadingQ, setLoadingQ] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const [answeredCount, setAnsweredCount] = useState(0);

  const fetchAnswered = useCallback(async () => {
    try {
      const list = await api.getAnswers();
      setHistory(list);
      setAnsweredCount(list.length);
      return list;
    } catch { return []; }
  }, []);

  const fetchNext = useCallback(async () => {
    setLoadingQ(true);
    try {
      const q = await api.nextQuestion();
      setCurrent(q);
      setAnswer("");
    } catch {
      setCurrent(null);
    } finally {
      setLoadingQ(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await fetchAnswered();
      await fetchNext();
    })();
  }, [fetchAnswered, fetchNext]);

  const submit = async () => {
    if (!current || !answer.trim() || submitting) return;
    setSubmitting(true);
    try {
      // Optimistic local state update — drives gating regardless of GET race
      const newEntry = {
        question_id: current.id,
        question: current.question,
        answer: answer.trim(),
        category: current.category,
      };
      setHistory(prev => [...prev, newEntry]);
      setAnsweredCount(prev => prev + 1);
      const optimisticCount = answeredCount + 1;

      const res = await api.submitAnswer(current.id, current.question, answer);
      // Use server count if returned
      if (res?.answered_count) setAnsweredCount(res.answered_count);

      // Clear current and let fetchNext drive the loading state
      setCurrent(null);
      setAnswer("");
      setSubmitting(false);

      if (optimisticCount >= MIN_QUESTIONS + 4) {
        await finalize();
      } else {
        await fetchNext();
      }
    } catch (e) {
      setSubmitting(false);
    }
  };

  const goBack = async () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    await api.deleteAnswer(last.question_id);
    setCurrent({ id: last.question_id, category: "previous", question: last.question });
    setAnswer(last.answer);
    setHistory(history.slice(0, -1));
    setAnsweredCount(c => Math.max(0, c - 1));
  };

  const finalize = async () => {
    setFinalizing(true);
    try { await api.updateMe({ phase: "GAMES", onboarding: { calibration_done: true } }); } catch {}
    await refresh();
    setTimeout(() => navigate("/games"), 1200);
  };

  const canFinish = answeredCount >= MIN_QUESTIONS;

  return (
    <Shell phase="CALIBRATION" sessionShort={user?.id?.slice(-6).toUpperCase()}>
      <div className="page-header">
        <div className="page-stage" data-testid="cal-counter">
          PSYCHOLOGICAL INTAKE — {answeredCount}/{MIN_QUESTIONS}+ ANSWERED
        </div>
        <h1 className="page-title">CALIBRATION</h1>
        <p className="page-lede">
          Answer openly. The System uses your written responses to model your behavioral fingerprint.
          There is no timer. There are no wrong answers.
        </p>
      </div>

      {loadingQ && (
        <div className="cal-q-loading">THE SYSTEM IS COMPOSING A QUESTION…</div>
      )}

      {!loadingQ && current && (
        <>
          <div className="cal-q-cat" data-testid="cal-category">{current.category}</div>
          <div className="cal-q-text" data-testid="cal-question">{current.question}</div>

          <textarea
            className="cal-answer"
            placeholder="Type your honest response…"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={6}
            data-testid="cal-answer"
          />

          <div className="cal-actions">
            <button
              className="ghost-action"
              onClick={goBack}
              disabled={history.length === 0 || submitting}
              data-testid="cal-back"
              style={{ flex: 1, marginTop: 0 }}
            >
              ← BACK
            </button>
            <button
              className="primary-action"
              onClick={submit}
              disabled={!answer.trim() || submitting}
              data-testid="cal-submit"
              style={{ flex: 2, marginTop: 0 }}
            >
              {submitting ? "RECORDING…" : "SUBMIT & CONTINUE"}
            </button>
          </div>
        </>
      )}

      <div className="flex-grow" />

      {canFinish && !finalizing && (
        <button
          className="apex-action"
          style={{ borderColor: "#fff", color: "#fff" }}
          onClick={finalize}
          data-testid="cal-finalize"
        >
          FINALIZE PROFILE & RECEIVE ASSIGNMENT
        </button>
      )}

      <div className="page-foot" style={{ marginTop: 14 }}>
        {answeredCount < MIN_QUESTIONS
          ? `${MIN_QUESTIONS - answeredCount} MORE TO UNLOCK ASSIGNMENT`
          : "PROFILE READY — FINALIZE WHEN READY"}
      </div>

      {finalizing && (
        <Overlay text="Compiling profile…" variant="neutral" testId="cal-finalizing" />
      )}
    </Shell>
  );
}
