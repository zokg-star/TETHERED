import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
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

const Faded = ({ children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
    style={{ minHeight: "100vh", background: "#000" }}
  >
    {children}
  </motion.div>
);

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Faded><Mandate /></Faded>} />
        <Route path="/identity" element={<RequireSession><Faded><Identity /></Faded></RequireSession>} />
        <Route path="/calibration" element={<RequireSession><Faded><Calibration /></Faded></RequireSession>} />
        <Route path="/hold" element={<RequireSession><Faded><Hold /></Faded></RequireSession>} />
        <Route path="/sync" element={<RequireSession><Faded><Sync /></Faded></RequireSession>} />
        <Route path="/tethered" element={<RequireSession><Faded><Tethered /></Faded></RequireSession>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
};

function App() {
  return (
    <div className="App">
      <SessionProvider>
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </SessionProvider>
    </div>
  );
}

export default App;
