import React from "react";
import { NavLink } from "react-router-dom";

// Order: MATCH | APEX | SYSTEM | PROFILE (right-most is PROFILE)
const TABS = [
  { to: "/app/match", label: "MATCH", testid: "tab-match" },
  { to: "/app/apex", label: "APEX", testid: "tab-apex" },
  { to: "/app/system", label: "SYSTEM", testid: "tab-system" },
  { to: "/app/profile", label: "PROFILE", testid: "tab-profile" },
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
