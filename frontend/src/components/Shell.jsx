import React from "react";

export const Shell = ({ children, phase, sessionShort }) => {
  return (
    <div className="tether-shell" data-testid="tether-shell">
      <div className="shell-bar shell-bar-onboard">
        <div className="shell-bar-left">
          <span className="shell-bar-brand">TETHER</span>
          <span className="compliance-pulse compliance-pulse-healthy" aria-hidden="true" />
        </div>
        <span className="shell-bar-meta">
          {phase || "—"}{sessionShort ? ` · ${sessionShort}` : ""}
        </span>
      </div>
      <div className="tether-page">
        {children}
      </div>
    </div>
  );
};

export const Overlay = ({ text, variant = "alert", testId = "system-overlay" }) => (
  <div className="system-overlay" data-testid={testId}>
    <div className={`overlay-panel ${variant}`}>
      <div className={`overlay-tag ${variant}`}>
        {variant === "neutral" ? "SYSTEM" : "ALERT"}
      </div>
      <div className="overlay-body">{text}</div>
    </div>
  </div>
);
