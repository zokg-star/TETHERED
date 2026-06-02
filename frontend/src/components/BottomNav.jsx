import React from "react";
import { NavLink } from "react-router-dom";

const TABS = [
  { to: "/app/match", label: "MATCH", testid: "tab-match" },
  { to: "/app/messages", label: "DOSSIER", testid: "tab-messages" },
  { to: "/app/freedom", label: "FREEDOM", testid: "tab-freedom" },
  { to: "/app/profile", label: "PROFILE", testid: "tab-profile" },
  { to: "/app/system", label: "SYSTEM", testid: "tab-system" },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" data-testid="bottom-nav">
      {TABS.map(t => (
        <NavLink
          key={t.to}
          to={t.to}
          className={({ isActive }) => `bottom-nav-item ${isActive ? "is-active" : ""}`}
          data-testid={t.testid}
        >
          <span className="bottom-nav-dot" />
          <span className="bottom-nav-label">{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
