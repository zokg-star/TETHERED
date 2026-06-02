import React from "react";
import { Outlet, useNavigate, Link } from "react-router-dom";
import BottomNav from "@/components/BottomNav";
import { useAuth } from "@/context/AuthContext";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const doLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="tether-shell tether-shell-app">
      <div className="shell-bar">
        <span className="shell-bar-brand">TETHER</span>
        <div className="shell-bar-actions">
          <Link to="/app/settings" className="shell-bar-icon" data-testid="settings-link" title="Settings" aria-label="Settings">⚙</Link>
          <button onClick={doLogout} className="shell-bar-icon" data-testid="logout-btn" title="Sign out" aria-label="Sign out">⏻</button>
        </div>
      </div>
      <div className="tether-page" style={{ paddingBottom: 96 }}>
        <Outlet />
      </div>
      <BottomNav />
    </div>
  );
}
