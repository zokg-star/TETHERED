import React from "react";

export const Shell = ({ children, phase, sessionShort }) => {
  return (
    <div className="tether-shell" data-testid="tether-shell">
      <div className="scanline" />
      <div className="tether-page">
        <div className="system-bar" data-testid="system-bar">
          <div>
            <span className="dot" />
            TETHER // 88-B
          </div>
          <div>
            PHASE: {phase || "—"} {sessionShort ? `// NODE ${sessionShort}` : ""}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Overlay = ({ text, variant = "alert", testId = "system-overlay" }) => (
  <div className="system-overlay" data-testid={testId}>
    <div className={`panel ${variant === "neutral" ? "neutral" : ""}`}>
      <div className="label-tag" style={{ marginBottom: 14 }}>
        {variant === "neutral" ? "SYSTEM NOTICE" : "COMPLIANCE ALERT"}
      </div>
      <div className={variant === "neutral" ? "system-body" : "system-alert"} style={{ fontSize: 12, lineHeight: 1.8 }}>
        {text}
      </div>
    </div>
  </div>
);
