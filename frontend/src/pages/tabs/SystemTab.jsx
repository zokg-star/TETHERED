import React, { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const PROACTIVE_AFTER_MS = 90_000; // 90s of inactivity → proactive nudge

export default function SystemTab() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollerRef = useRef(null);
  const lastInteractionRef = useRef(Date.now());
  const proactiveTimerRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const hist = await api.chatHistory();
        if (hist.length === 0) {
          const opener = (
            `Hello${user?.name ? ", " + user.name : ""}. I am the System. I have read your file. ` +
            `I am here whenever you want to talk — about your day, your match, or anything else. ` +
            `Where would you like to begin?`
          );
          setMessages([{ role: "assistant", content: opener, ts: new Date().toISOString() }]);
        } else {
          setMessages(hist);
        }
      } catch {}
    })();
  }, [user?.name]);

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
  }, [messages, sending]);

  // Schedule proactive opener after inactivity
  useEffect(() => {
    const scheduleProactive = () => {
      clearTimeout(proactiveTimerRef.current);
      proactiveTimerRef.current = setTimeout(async () => {
        // Only push if last message was from the assistant (don't double-up if mid-conversation)
        try {
          const { message } = await api.proactive();
          setMessages(m => {
            const last = m[m.length - 1];
            if (last && last.role === "user") return m; // user was typing recently
            return [...m, { role: "assistant", content: message, ts: new Date().toISOString(), proactive: true }];
          });
        } catch {}
      }, PROACTIVE_AFTER_MS);
    };
    scheduleProactive();
    return () => clearTimeout(proactiveTimerRef.current);
  }, [messages]);

  const send = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    lastInteractionRef.current = Date.now();
    setMessages(m => [...m, { role: "user", content: text, ts: new Date().toISOString() }]);
    setSending(true);
    try {
      const { reply } = await api.chatSend(text);
      setMessages(m => [...m, { role: "assistant", content: reply, ts: new Date().toISOString() }]);
    } catch {
      setMessages(m => [...m, { role: "assistant", content: "Connection lost. Try again.", ts: new Date().toISOString() }]);
    } finally { setSending(false); }
  };

  const clear = async () => {
    if (!window.confirm("Clear conversation with The System?")) return;
    await api.chatClear();
    setMessages([{
      role: "assistant",
      content: "Record cleared. We start fresh. How are you, really?",
      ts: new Date().toISOString(),
    }]);
  };

  const quickPrompts = [
    "How was my day, based on what you know?",
    "Give me advice on my current match.",
    "I'm overthinking something.",
    "What patterns do you see in me?",
  ];

  return (
    <div className="chat-shell" data-testid="system-chat-shell">
      <div className="chat-head">
        <div>
          <div className="chat-head-tag">THE SYSTEM</div>
          <div className="chat-head-sub">Always listening · Always analyzing</div>
        </div>
        <button className="chat-head-action" onClick={clear} data-testid="chat-clear">CLEAR</button>
      </div>

      <div className="chat-scroll" ref={scrollerRef} data-testid="chat-scroll">
        {messages.map((m, i) => (
          <div key={i} className={`chat-row chat-row-${m.role}`}>
            <div className={`chat-bubble chat-bubble-${m.role}`} data-testid={`chat-msg-${m.role}`}>
              {m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="chat-row chat-row-assistant">
            <div className="chat-bubble chat-bubble-assistant chat-bubble-typing">
              <span/><span/><span/>
            </div>
          </div>
        )}
      </div>

      {messages.length <= 2 && !sending && (
        <div className="chat-suggestions">
          {quickPrompts.map(q => (
            <button key={q} className="chat-suggestion" onClick={() => setInput(q)} data-testid={`chat-suggest-${q.slice(0,8)}`}>
              {q}
            </button>
          ))}
        </div>
      )}

      <div className="chat-composer">
        <textarea
          className="chat-composer-input"
          placeholder="Talk to the System…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
          }}
          rows={1}
          data-testid="chat-input"
        />
        <button
          className="chat-composer-send"
          onClick={send}
          disabled={!input.trim() || sending}
          data-testid="chat-send"
          aria-label="Send"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
