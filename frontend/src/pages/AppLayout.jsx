import React from "react";
import { Outlet } from "react-router-dom";
import BottomNav from "@/components/BottomNav";
import CompliancePulse from "@/components/CompliancePulse";

export default function AppLayout() {
  return (
    <div className="tether-shell tether-shell-app">
      <div className="shell-bar">
        <div className="shell-bar-left">
          <span className="shell-bar-brand">TETHER</span>
          <CompliancePulse />
        </div>
      </div>
      <div className="tether-page" style={{ paddingBottom: 96 }}>
        <Outlet />
      </div>
      <BottomNav />
    </div>
  );
}
