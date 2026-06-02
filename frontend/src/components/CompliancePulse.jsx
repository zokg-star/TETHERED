import React from "react";
import { useAuth } from "@/context/AuthContext";

export default function CompliancePulse() {
  const { user } = useAuth();
  const ci = user?.compliance_index ?? 100;
  let state = "healthy";
  if (ci < 60) state = "danger";
  else if (ci < 85) state = "warning";
  return (
    <span
      className={`compliance-pulse compliance-pulse-${state}`}
      data-testid="compliance-pulse"
      title={`Compliance ${ci}%`}
      aria-label={`Compliance ${ci}%`}
    />
  );
}
