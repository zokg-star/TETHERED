import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const fmtMs = (ms) => {
  if (ms < 0) ms = 0;
  const t = Math.floor(ms / 1000);
  return {
    d: String(Math.floor(t / 86400)).padStart(2, "0"),
    h: String(Math.floor((t % 86400) / 3600)).padStart(2, "0"),
    m: String(Math.floor((t % 3600) / 60)).padStart(2, "0"),
    s: String(t % 60).padStart(2, "0"),
  };
};

const fmtSlot = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

function ProposeDate({ match, onProposed }) {
  // Default: 3 nice round time slots over next 72 hours
  const defaults = [1, 2, 3].map(i => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(19, 0, 0, 0);
    return d.toISOString();
  });
  const [slots, setSlots] = useState(defaults);
  const [location, setLocation] = useState("Cafe near you");
  const [submitting, setSubmitting] = useState(false);

  const updateSlot = (i, val) => {
    const next = [...slots];
    next[i] = new Date(val).toISOString();
    setSlots(next);
  };

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.proposeDate(slots.map(ts => ({ ts, location })));
      onProposed(res);
    } finally { setSubmitting(false); }
  };

  return (
    <div className="date-card">
      <div className="date-card-tag">SYSTEM DIRECTIVE</div>
      <div className="date-card-title">Schedule a meeting within 72 hours</div>
      <div className="date-card-text">
        Both parties have accepted. Propose 3 time slots. Subject {match.designation} will accept one.
        Failure to schedule within the window will reduce your compliance index.
      </div>

      <div className="date-slots">
        {slots.map((s, i) => (
          <div className="date-slot-row" key={i}>
            <span className="date-slot-num">SLOT {i + 1}</span>
            <input
              type="datetime-local"
              className="date-slot-input"
              value={new Date(new Date(s).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
              onChange={(e) => updateSlot(i, e.target.value)}
              data-testid={`date-slot-${i}`}
            />
          </div>
        ))}
      </div>

      <div className="field" style={{ marginTop: 14 }}>
        <label className="field-label">LOCATION</label>
        <input
          type="text"
          className="field-input"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Cafe, park, restaurant…"
          data-testid="date-location-input"
        />
      </div>

      <button className="primary-action" onClick={submit} disabled={submitting} data-testid="date-propose-submit" style={{ marginTop: 16 }}>
        {submitting ? "SUBMITTING…" : "PROPOSE TO MATCH"}
      </button>
    </div>
  );
}

function ScheduledDate({ date, match, onCheckin }) {
  const [now, setNow] = useState(Date.now());
  const [tip, setTip] = useState("");

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    (async () => {
      try { const r = await api.dateGuidance(); setTip(r.tip); } catch {}
    })();
    return () => clearInterval(t);
  }, []);

  const slot = date.confirmed_slot;
  const slotMs = new Date(slot.ts).getTime() - now;
  const t = fmtMs(slotMs);
  const canCheckin = slotMs <= 30 * 60 * 1000; // within 30 min of scheduled

  return (
    <div className="date-card">
      <div className="date-card-tag is-ok">DATE LOCKED</div>
      <div className="date-card-title">{fmtSlot(slot.ts)}</div>
      <div className="date-card-meta">{slot.location}</div>

      <div className="clock clock-slim" style={{ marginTop: 14 }}>
        <div className="clock-label">TIME UNTIL MEETING</div>
        <div className="clock-digits">
          <span>{t.d}</span><span className="clock-sep">:</span>
          <span>{t.h}</span><span className="clock-sep">:</span>
          <span>{t.m}</span><span className="clock-sep">:</span>
          <span>{t.s}</span>
        </div>
      </div>

      <div className="date-checklist">
        <div className="dossier-section-label">PRE-DATE CHECKLIST</div>
        <ul className="checklist">
          <li>✓ Profile reviewed</li>
          <li>✓ Match notified</li>
          <li>○ Confirm meeting place 4 hours prior</li>
          <li>○ Arrive within 10 minutes of scheduled time</li>
          <li>○ Stay for minimum 60 minutes to validate</li>
        </ul>
      </div>

      {tip && (
        <div className="date-tip" data-testid="date-tip">
          <span className="date-tip-tag">SYSTEM TIP</span>
          <span className="date-tip-text">{tip}</span>
        </div>
      )}

      <button
        className="primary-action"
        onClick={onCheckin}
        disabled={!canCheckin}
        data-testid="date-checkin"
        style={{ marginTop: 16 }}
      >
        {canCheckin ? "I'M HERE · CHECK IN" : "CHECK-IN AVAILABLE 30 MIN BEFORE"}
      </button>
    </div>
  );
}

function InProgressDate({ date, onEnd }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const userArrived = date.user_arrived_at ? new Date(date.user_arrived_at).getTime() : null;
  const matchArrived = date.match_arrived_at ? new Date(date.match_arrived_at).getTime() : null;
  const both = userArrived && matchArrived;
  const elapsedMs = both ? now - matchArrived : 0;
  const remaining = date.required_minutes * 60 * 1000 - elapsedMs;
  const t = fmtMs(remaining);
  const metWindow = elapsedMs >= date.required_minutes * 60 * 1000;

  let etaText = "";
  if (userArrived && !matchArrived) {
    const elapsed = Math.floor((now - userArrived) / 1000);
    etaText = `Counterpart en route · ETA ${Math.max(0, 60 - elapsed)}s`;
  }

  return (
    <div className="date-card">
      <div className="date-card-tag is-live">LIVE</div>
      <div className="date-card-title">INTERACTION WINDOW</div>

      <div className="date-presence">
        <div className={`date-presence-node ${userArrived ? "is-here" : ""}`}>
          <span className="date-presence-dot" />
          <span>YOU · {userArrived ? "PRESENT" : "AWAITING"}</span>
        </div>
        <div className={`date-presence-node ${matchArrived ? "is-here" : ""}`}>
          <span className="date-presence-dot" />
          <span>MATCH · {matchArrived ? "PRESENT" : "EN ROUTE"}</span>
        </div>
      </div>

      {etaText && <div className="date-eta" data-testid="date-eta">{etaText}</div>}

      {both && (
        <>
          <div className="clock clock-slim" style={{ marginTop: 14 }}>
            <div className="clock-label">{metWindow ? "WINDOW MET" : "REMAINING"}</div>
            <div className="clock-digits">
              <span>{t.h}</span><span className="clock-sep">:</span>
              <span>{t.m}</span><span className="clock-sep">:</span>
              <span>{t.s}</span>
            </div>
            <div className="clock-units">HRS · MIN · SEC</div>
          </div>
          <button className="primary-action" onClick={onEnd} style={{ marginTop: 16 }} data-testid="date-end">
            {metWindow ? "END DATE & EVALUATE" : "END EARLY (FAIL)"}
          </button>
        </>
      )}
    </div>
  );
}

function EvaluationForm({ onSubmitted }) {
  const [ratings, setRatings] = useState({ emotional_connection: 0, trust: 0, comfort: 0, interest: 0 });
  const [reflection, setReflection] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (k, v) => setRatings(r => ({ ...r, [k]: v }));

  const labels = [
    { k: "emotional_connection", l: "EMOTIONAL CONNECTION" },
    { k: "trust", l: "TRUST" },
    { k: "comfort", l: "COMFORT" },
    { k: "interest", l: "INTEREST" },
  ];

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const r = await api.evaluateDate({ ...ratings, reflection });
      onSubmitted(r);
    } finally { setSubmitting(false); }
  };

  const valid = labels.every(({ k }) => ratings[k] > 0);

  return (
    <div className="date-card">
      <div className="date-card-tag">POST-DATE</div>
      <div className="date-card-title">RATE YOUR EXPERIENCE</div>
      <div className="date-card-text">Honest answers improve future assignments.</div>

      <div className="rate-list">
        {labels.map(({ k, l }) => (
          <div className="rate-row" key={k}>
            <div className="rate-label">{l}</div>
            <div className="rate-dots">
              {[1,2,3,4,5].map(n => (
                <button
                  key={n}
                  className={`rate-dot ${ratings[k] >= n ? "is-on" : ""}`}
                  onClick={() => set(k, n)}
                  data-testid={`rate-${k}-${n}`}
                  aria-label={`${l} ${n}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <textarea
        className="cal-answer"
        placeholder="Optional reflection — what stood out?"
        value={reflection}
        onChange={e => setReflection(e.target.value)}
        rows={3}
        style={{ marginTop: 14 }}
        data-testid="rate-reflection"
      />

      <button className="primary-action" onClick={submit} disabled={!valid || submitting} style={{ marginTop: 14 }} data-testid="rate-submit">
        {submitting ? "SUBMITTING…" : "SUBMIT EVALUATION"}
      </button>
    </div>
  );
}

function VerdictCard({ verdict, onDismiss }) {
  const isOk = verdict?.verdict === "VALIDATED CONNECTION";
  return (
    <div className="date-card">
      <div className={`date-card-tag ${isOk ? "is-ok" : "is-bad"}`}>SYSTEM VERDICT</div>
      <div className="date-card-title" style={{ color: isOk ? "#fff" : "var(--crimson)" }}>{verdict.verdict}</div>
      <div className="date-card-text">Average score: {verdict.avg_score} / 5</div>
      <button className="ghost-action" onClick={onDismiss} style={{ marginTop: 14 }} data-testid="verdict-dismiss">CONTINUE</button>
    </div>
  );
}

export default function MatchTab() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [match, setMatch] = useState(null);
  const [freedom, setFreedom] = useState(null);
  const [date, setDate] = useState(null);
  const [verdict, setVerdict] = useState(null);
  const [err, setErr] = useState("");
  const [photoIdx, setPhotoIdx] = useState(0);

  const loadDate = useCallback(async () => {
    try {
      const r = await api.currentDate();
      setDate(r.date);
    } catch { setDate(null); }
  }, []);

  useEffect(() => {
    (async () => {
      try { setMatch(await api.currentMatch()); }
      catch { setErr("No active assignment."); }
      try { setFreedom(await api.freedom()); } catch {}
      await loadDate();
    })();
    // Poll for date state every 3s to catch counterpart arrival
    const poll = setInterval(loadDate, 3000);
    return () => clearInterval(poll);
  }, [loadDate]);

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

  const handleCheckin = async () => {
    await api.checkinDate();
    await loadDate();
  };

  const handleEnd = async () => {
    const r = await api.endDate();
    if (r.status === "FAILED") {
      setVerdict({ verdict: "TERMINATED", avg_score: 0 });
      setDate(null);
    } else {
      await loadDate();
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-stage">ACTIVE ASSIGNMENT</div>
        <h1 className="page-title">MATCH</h1>
      </div>

      {photos.length > 0 && (
        <div className="match-photos">
          <div className="match-photo-frame">
            <img src={photos[photoIdx]} alt="" data-testid="match-photo" />
            {photos.length > 1 && (
              <>
                <button className="match-photo-nav prev" onClick={() => setPhotoIdx(i => (i - 1 + photos.length) % photos.length)} data-testid="match-photo-prev">‹</button>
                <button className="match-photo-nav next" onClick={() => setPhotoIdx(i => (i + 1) % photos.length)} data-testid="match-photo-next">›</button>
                <div className="match-photo-dots">
                  {photos.map((_, i) => <span key={i} className={`match-photo-dot ${i === photoIdx ? "is-active" : ""}`} />)}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="match-id-row">
        <div>
          <div className="match-id-name" data-testid="match-name">SUBJECT {match.designation}</div>
          <div className="match-id-sub">{match.occupation} · {match.age} · {match.distance_mi} mi away</div>
        </div>
        <div className="match-id-score">
          <div className="match-id-score-val">{match.compatibility_index}%</div>
          <div className="match-id-score-lbl">MATCH</div>
        </div>
      </div>

      {/* DATE FLOW — main interactive section */}
      {verdict && <VerdictCard verdict={verdict} onDismiss={() => setVerdict(null)} />}

      {!verdict && !date && match && (
        <ProposeDate match={match} onProposed={(d) => setDate(d)} />
      )}

      {!verdict && date && date.status === "SCHEDULED" && (
        <ScheduledDate date={date} match={match} onCheckin={handleCheckin} />
      )}

      {!verdict && date && date.status === "IN_PROGRESS" && (
        <InProgressDate date={date} onEnd={handleEnd} />
      )}

      {!verdict && date && date.status === "AWAITING_EVAL" && (
        <EvaluationForm onSubmitted={(r) => { setVerdict(r); setDate(null); }} />
      )}

      {/* Full report — always visible */}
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
        <div className="dossier-section-label">DEEP VECTORS{user?.is_apex_tier ? "" : " · APEX"}</div>
        {["apex_volatility", "apex_rejection", "apex_conflict"].map((k) => (
          <div className="vector-row" key={k}>
            <span className="vector-label">{k.replace("apex_", "").toUpperCase()}</span>
            <span className={`vector-value ${user?.is_apex_tier ? "" : "vector-value-locked"}`}>{match[k]}</span>
          </div>
        ))}
      </div>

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
                  <span>{c.distance_mi} mi</span>
                  <span className="apex-tease-score">{c.compatibility_index}%</span>
                </div>
              </div>
            ))}
          </div>
          <button className="apex-action" style={{ marginTop: 14 }} onClick={() => navigate("/app/apex")} data-testid="match-apex-cta">
            UNLOCK WITH APEX
          </button>
        </>
      )}
    </>
  );
}
