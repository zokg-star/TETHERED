import React, { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api";

export default function SystemTab() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollerRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const hist = await api.chatHistory();
        if (hist.length === 0) {
          setMessages([{
            role: "assistant",
            content: "I am here. Speak when ready. I will listen. The more you tell me, the better I can advise you.",
            ts: new Date().toISOString(),
          }]);
        } else {
          setMessages(hist);
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
  }, [messages, sending]);

  const send = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    setMessages(m => [...m, { role: "user", content: text, ts: new Date().toISOString() }]);
    setSending(true);
    try {
      const { reply } = await api.chatSend(text);
      setMessages(m => [...m, { role: "assistant", content: reply, ts: new Date().toISOString() }]);
    } catch (e) {
      setMessages(m => [...m, { role: "assistant", content: "// signal lost. try again.", ts: new Date().toISOString() }]);
    } finally {
      setSending(false);
    }
  };

  const clear = async () => {
    if (!window.confirm("Clear conversation with The System?")) return;
    await api.chatClear();
    setMessages([{
      role: "assistant",
      content: "Record cleared. Begin again when ready.",
      ts: new Date().toISOString(),
    }]);
  };

  return (
    <div className="system-chat-shell">
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div className="page-stage">DIRECT LINE</div>
        <h1 className="page-title">SYSTEM</h1>
      </div>

      <div className="system-chat" ref={scrollerRef} data-testid="system-chat-scroll">
        {messages.map((m, i) => (
          <div key={i} className={`system-msg system-msg-${m.role}`} data-testid={`chat-msg-${m.role}`}>
            <div className="system-msg-tag">{m.role === "user" ? "YOU" : "SYSTEM"}</div>
            <div className="system-msg-body">{m.content}</div>
          </div>
        ))}
        {sending && (
          <div className="system-msg system-msg-assistant">
            <div className="system-msg-tag">SYSTEM</div>
            <div className="system-msg-body"><span className="dots-loading"><span/><span/><span/></span></div>
          </div>
        )}
      </div>

      <div className="system-chat-input">
        <textarea
          className="system-chat-textarea"
          placeholder="Tell me about your day, your match, anything…"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
          }}
          rows={2}
          data-testid="chat-input"
        />
        <div className="system-chat-row">
          <button className="ghost-action" onClick={clear} style={{ marginTop: 0, width: "auto" }} data-testid="chat-clear">CLEAR</button>
          <button className="primary-action" onClick={send} disabled={!input.trim() || sending} style={{ marginTop: 0, width: "auto", padding: "12px 24px" }} data-testid="chat-send">
            {sending ? "…" : "SEND"}
          </button>
        </div>
      </div>
    </div>
  );
}
