import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Overlay } from "@/components/Shell";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

// Game 1: Reaction speed — tap when dot turns white. 3 trials, score = avg ms.
function ReactionGame({ onDone }) {
  const [state, setState] = useState("idle"); // idle, waiting, go, done
  const [trial, setTrial] = useState(0);
  const [times, setTimes] = useState([]);
  const [tooSoon, setTooSoon] = useState(false);
  const startRef = useRef(0);
  const timerRef = useRef(null);

  const begin = () => {
    setState("waiting");
    setTooSoon(false);
    const delay = 1200 + Math.random() * 2000;
    timerRef.current = setTimeout(() => {
      startRef.current = Date.now();
      setState("go");
    }, delay);
  };

  const tap = () => {
    if (state === "waiting") {
      clearTimeout(timerRef.current);
      setTooSoon(true);
      setState("idle");
      return;
    }
    if (state === "go") {
      const dt = Date.now() - startRef.current;
      const newTimes = [...times, dt];
      setTimes(newTimes);
      if (newTimes.length >= 3) {
        const avg = Math.round(newTimes.reduce((a, b) => a + b, 0) / newTimes.length);
        setState("done");
        onDone(avg);
      } else {
        setTrial(t => t + 1);
        setState("idle");
      }
    }
  };

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return (
    <div className="game-stage">
      <div className="game-meta">TRIAL {Math.min(trial + 1, 3)} / 3</div>
      {state === "idle" && (
        <button className="game-orb is-idle" onClick={begin} data-testid="reaction-start">TAP TO START</button>
      )}
      {state === "waiting" && (
        <button className="game-orb is-waiting" onClick={tap} data-testid="reaction-wait">WAIT…</button>
      )}
      {state === "go" && (
        <button className="game-orb is-go" onClick={tap} data-testid="reaction-go">NOW</button>
      )}
      {state === "done" && (
        <div className="game-result" data-testid="reaction-result">
          AVG REACTION: {Math.round(times.reduce((a,b)=>a+b,0)/times.length)}ms
        </div>
      )}
      {tooSoon && <div className="game-warn">TOO EARLY — RESTART</div>}
      {times.length > 0 && state !== "done" && (
        <div className="game-trial-results">
          {times.map((t,i) => <span key={i}>{t}ms</span>)}
        </div>
      )}
    </div>
  );
}

// Game 2: Pattern memory — show sequence of taps, user repeats
function MemoryGame({ onDone }) {
  const [level, setLevel] = useState(1);
  const [sequence, setSequence] = useState([]);
  const [showing, setShowing] = useState(false);
  const [activeBox, setActiveBox] = useState(-1);
  const [userInput, setUserInput] = useState([]);
  const [state, setState] = useState("idle"); // idle, showing, input, done, fail

  const generate = (lv) => {
    const seq = [];
    for (let i = 0; i < lv + 2; i++) seq.push(Math.floor(Math.random() * 4));
    return seq;
  };

  const playSequence = async (seq) => {
    setShowing(true);
    setState("showing");
    for (const idx of seq) {
      setActiveBox(idx);
      await new Promise(r => setTimeout(r, 500));
      setActiveBox(-1);
      await new Promise(r => setTimeout(r, 250));
    }
    setShowing(false);
    setState("input");
  };

  const startLevel = (lv) => {
    setUserInput([]);
    const seq = generate(lv);
    setSequence(seq);
    setTimeout(() => playSequence(seq), 400);
  };

  const tap = (i) => {
    if (state !== "input") return;
    const next = [...userInput, i];
    setUserInput(next);
    if (sequence[next.length - 1] !== i) {
      // fail
      setState("done");
      onDone(level - 1);
      return;
    }
    if (next.length === sequence.length) {
      if (level >= 4) {
        setState("done");
        onDone(level);
      } else {
        setLevel(l => l + 1);
        setTimeout(() => startLevel(level + 1), 800);
      }
    }
  };

  return (
    <div className="game-stage">
      <div className="game-meta">LEVEL {level} / 4</div>
      {state === "idle" && (
        <button className="game-cta" onClick={() => startLevel(1)} data-testid="memory-start">BEGIN</button>
      )}
      {(state === "showing" || state === "input") && (
        <>
          <div className="game-grid">
            {[0,1,2,3].map(i => (
              <button key={i}
                className={`game-cell ${activeBox === i ? "is-lit" : ""}`}
                onClick={() => tap(i)}
                disabled={showing}
                data-testid={`memory-cell-${i}`}
              />
            ))}
          </div>
          <div className="game-hint">{state === "showing" ? "WATCH" : "REPEAT THE SEQUENCE"}</div>
        </>
      )}
      {state === "done" && (
        <div className="game-result" data-testid="memory-result">LEVEL REACHED: {level}</div>
      )}
    </div>
  );
}

// Game 3: Value sort — drag-rank 6 traits
const VALUES = ["Honesty", "Ambition", "Stability", "Adventure", "Loyalty", "Independence"];

function ValueSortGame({ onDone }) {
  const [order, setOrder] = useState(() => [...VALUES].sort(() => Math.random() - 0.5));
  const [done, setDone] = useState(false);

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[idx], next[target]] = [next[target], next[idx]];
    setOrder(next);
  };

  const finish = () => {
    setDone(true);
    onDone(order);
  };

  return (
    <div className="game-stage">
      <div className="game-meta">RANK MOST → LEAST IMPORTANT</div>
      <ol className="value-list">
        {order.map((v, i) => (
          <li key={v} className="value-row" data-testid={`value-row-${v.toLowerCase()}`}>
            <span className="value-rank">{i + 1}</span>
            <span className="value-name">{v}</span>
            <span className="value-buttons">
              <button onClick={() => move(i, -1)} disabled={i === 0 || done} data-testid={`value-up-${v.toLowerCase()}`}>↑</button>
              <button onClick={() => move(i, 1)} disabled={i === order.length - 1 || done} data-testid={`value-down-${v.toLowerCase()}`}>↓</button>
            </span>
          </li>
        ))}
      </ol>
      {!done && (
        <button className="primary-action" onClick={finish} style={{ marginTop: 14 }} data-testid="value-submit">
          CONFIRM RANKING
        </button>
      )}
      {done && <div className="game-result">RANKING SUBMITTED</div>}
    </div>
  );
}

const GAMES = [
  { id: "reaction", title: "REACTION SPEED", lede: "Measures impulse control. Tap the orb the moment it turns white. Do not tap early." },
  { id: "memory", title: "PATTERN MEMORY", lede: "Measures cognitive load. Watch the sequence and repeat it. 4 levels." },
  { id: "value_sort", title: "VALUE SORT", lede: "Measures priorities. Rank these traits from most to least important to you." },
];

export default function Games() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [idx, setIdx] = useState(0);
  const [completed, setCompleted] = useState({});
  const [finalizing, setFinalizing] = useState(false);

  const current = GAMES[idx];

  const handleDone = async (score) => {
    try {
      await api.gameScore(current.id, score);
    } catch {}
    setCompleted(c => ({ ...c, [current.id]: score }));
  };

  const goNext = async () => {
    if (idx + 1 < GAMES.length) {
      setIdx(i => i + 1);
    } else {
      setFinalizing(true);
      await api.updateMe({ phase: "PHOTOS", onboarding: { games_done: true } });
      await refresh();
      setTimeout(() => navigate("/photos"), 900);
    }
  };

  const isCurrentDone = completed[current.id] !== undefined;

  return (
    <Shell phase="GAMES">
      <div className="page-header">
        <div className="page-stage">EVALUATION {idx + 1} OF {GAMES.length}</div>
        <h1 className="page-title">{current.title}</h1>
        <p className="page-lede">{current.lede}</p>
      </div>

      {current.id === "reaction" && !isCurrentDone && <ReactionGame onDone={handleDone} />}
      {current.id === "memory" && !isCurrentDone && <MemoryGame onDone={handleDone} />}
      {current.id === "value_sort" && !isCurrentDone && <ValueSortGame onDone={handleDone} />}

      {isCurrentDone && (
        <div className="game-complete">
          <div className="game-complete-tag">RECORDED</div>
          <div className="game-complete-text">
            {current.id === "reaction" && `Avg reaction time: ${completed.reaction}ms`}
            {current.id === "memory" && `Reached level: ${completed.memory}`}
            {current.id === "value_sort" && `Top value: ${completed.value_sort?.[0]}`}
          </div>
        </div>
      )}

      <div className="flex-grow" />

      {isCurrentDone && (
        <button className="primary-action" onClick={goNext} disabled={finalizing} data-testid="game-next">
          {finalizing ? "…" : idx + 1 < GAMES.length ? "NEXT EVALUATION" : "CONTINUE TO PHOTOS"}
        </button>
      )}

      {finalizing && <Overlay text="Recording metrics…" variant="neutral" />}
    </Shell>
  );
}
