import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { SessionProvider, useSession } from "@/context/SessionContext";
import Mandate from "@/pages/Mandate";
import Identity from "@/pages/Identity";
import Calibration from "@/pages/Calibration";
import Hold from "@/pages/Hold";
import Sync from "@/pages/Sync";
import Tethered from "@/pages/Tethered";

const RequireSession = ({ children }) => {
  const { sessionId } = useSession();
  if (!sessionId) return <Navigate to="/" replace />;
  return children;
};

function App() {
  return (
    <div className="App">
      <SessionProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Mandate />} />
            <Route path="/identity" element={<RequireSession><Identity /></RequireSession>} />
            <Route path="/calibration" element={<RequireSession><Calibration /></RequireSession>} />
            <Route path="/hold" element={<RequireSession><Hold /></RequireSession>} />
            <Route path="/sync" element={<RequireSession><Sync /></RequireSession>} />
            <Route path="/tethered" element={<RequireSession><Tethered /></RequireSession>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </div>
  );
}

export default App;
