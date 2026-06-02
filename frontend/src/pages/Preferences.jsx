import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "@/components/Shell";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const GENDER_OPTIONS = [
  { value: "woman", label: "WOMAN" },
  { value: "man", label: "MAN" },
  { value: "nonbinary", label: "NON-BINARY" },
  { value: "other", label: "OTHER" },
];
const INTEREST_OPTIONS = [
  { value: "men", label: "MEN" },
  { value: "women", label: "WOMEN" },
  { value: "everyone", label: "EVERYONE" },
];
const LOOKING_FOR_OPTIONS = [
  { value: "long_term", label: "LONG-TERM" },
  { value: "short_term", label: "SHORT-TERM" },
  { value: "undecided", label: "UNDECIDED" },
];
const STYLE_OPTIONS = [
  { value: "equal", label: "EQUAL PARTNERSHIP" },
  { value: "provider", label: "A PROVIDER" },
  { value: "nurturer", label: "A NURTURER" },
  { value: "adventurer", label: "AN ADVENTURER" },
];
const KEY_TRAITS = [
  "Honesty", "Ambition", "Stability", "Intelligence", "Humor",
  "Loyalty", "Spontaneity", "Empathy", "Independence", "Communication",
  "Physical attraction", "Shared values",
];

export default function Preferences() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState("");
  const [interested, setInterested] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const [style, setStyle] = useState("");
  const [perfectMatch, setPerfectMatch] = useState("");
  const [traits, setTraits] = useState([]);
  const [saving, setSaving] = useState(false);

  const toggleTrait = (t) => {
    setTraits(prev => prev.includes(t) ? prev.filter(x => x !== t) : prev.length < 5 ? [...prev, t] : prev);
  };

  const next = () => setStep(s => s + 1);
  const back = () => setStep(s => Math.max(0, s - 1));

  const finish = async () => {
    setSaving(true);
    try {
      await api.updateMe({
        gender, interested_in: interested, looking_for: lookingFor,
        relationship_style: style, perfect_match_description: perfectMatch,
        key_traits: traits,
        onboarding: { preferences_done: true },
        phase: "CALIBRATION",
      });
      await refresh();
      navigate("/calibration");
    } finally { setSaving(false); }
  };

  const stepValid = [
    !!gender,
    !!interested,
    !!lookingFor,
    !!style,
    perfectMatch.trim().length >= 10,
    traits.length >= 3,
  ][step];

  const totalSteps = 6;

  return (
    <Shell phase="PREFERENCES">
      <div className="page-header">
        <div className="page-stage">STEP {step + 1} OF {totalSteps}</div>
        <h1 className="page-title">PREFERENCES</h1>
      </div>

      <div className="thin-progress" style={{ marginBottom: 22 }}>
        <div className="thin-progress-bar">
          <div className="thin-progress-fill" style={{ width: `${((step + 1) / totalSteps) * 100}%` }} />
        </div>
      </div>

      {step === 0 && (
        <>
          <p className="page-lede">How do you identify?</p>
          <div className="choice-stack">
            {GENDER_OPTIONS.map(o => (
              <button key={o.value} className={`choice ${gender === o.value ? "is-active" : ""}`}
                onClick={() => setGender(o.value)} data-testid={`pref-gender-${o.value}`}>
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <p className="page-lede">Who are you interested in?</p>
          <div className="choice-stack">
            {INTEREST_OPTIONS.map(o => (
              <button key={o.value} className={`choice ${interested === o.value ? "is-active" : ""}`}
                onClick={() => setInterested(o.value)} data-testid={`pref-interested-${o.value}`}>
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <p className="page-lede">What are you looking for?</p>
          <div className="choice-stack">
            {LOOKING_FOR_OPTIONS.map(o => (
              <button key={o.value} className={`choice ${lookingFor === o.value ? "is-active" : ""}`}
                onClick={() => setLookingFor(o.value)} data-testid={`pref-looking-${o.value}`}>
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <p className="page-lede">In your ideal relationship, you want…</p>
          <div className="choice-stack">
            {STYLE_OPTIONS.map(o => (
              <button key={o.value} className={`choice ${style === o.value ? "is-active" : ""}`}
                onClick={() => setStyle(o.value)} data-testid={`pref-style-${o.value}`}>
                {o.label}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 4 && (
        <>
          <p className="page-lede">Describe your ideal match in your own words. Be specific.</p>
          <textarea className="cal-answer"
            placeholder="What kind of person do you want to be with? What do they value? How do they treat you?"
            value={perfectMatch}
            onChange={(e) => setPerfectMatch(e.target.value)}
            rows={6}
            data-testid="pref-perfect-match"
          />
          <div className="page-foot" style={{ textAlign: "left" }}>{perfectMatch.length}/10 minimum</div>
        </>
      )}

      {step === 5 && (
        <>
          <p className="page-lede">Pick 3–5 traits that matter most to you in a partner.</p>
          <div className="trait-grid">
            {KEY_TRAITS.map(t => (
              <button key={t}
                className={`trait-chip ${traits.includes(t) ? "is-active" : ""}`}
                onClick={() => toggleTrait(t)}
                data-testid={`pref-trait-${t.toLowerCase().replace(/ /g, "-")}`}>
                {t}
              </button>
            ))}
          </div>
          <div className="page-foot" style={{ textAlign: "left" }}>{traits.length} selected · pick 3–5</div>
        </>
      )}

      <div className="flex-grow" />

      <div className="cal-actions" style={{ marginTop: 24 }}>
        <button className="ghost-action" onClick={back} disabled={step === 0} style={{ flex: 1, marginTop: 0 }} data-testid="pref-back">← BACK</button>
        {step < totalSteps - 1 ? (
          <button className="primary-action" onClick={next} disabled={!stepValid} style={{ flex: 2, marginTop: 0 }} data-testid="pref-next">CONTINUE</button>
        ) : (
          <button className="primary-action" onClick={finish} disabled={!stepValid || saving} style={{ flex: 2, marginTop: 0 }} data-testid="pref-finish">
            {saving ? "…" : "CONTINUE"}
          </button>
        )}
      </div>
    </Shell>
  );
}
