import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider, useAuth } from "@/context/AuthContext";

import Mandate from "@/pages/Mandate";
import Auth from "@/pages/Auth";
import Welcome from "@/pages/Welcome";
import Preferences from "@/pages/Preferences";
import Calibration from "@/pages/Calibration";
import Games from "@/pages/Games";
import PhotoStep from "@/pages/PhotoStep";
import FaceScan from "@/pages/FaceScan";
import Hold from "@/pages/Hold";
import AppLayout from "@/pages/AppLayout";
import MatchTab from "@/pages/tabs/MatchTab";
import ApexTab from "@/pages/tabs/ApexTab";
import ProfileTab from "@/pages/tabs/ProfileTab";
import SystemTab from "@/pages/tabs/SystemTab";

const Loader = () => (
  <div style={{ background: "#000", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <div className="loader-dots"><span/><span/><span/></div>
  </div>
);

const RequireAuth = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const RedirectIfAuthed = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (user) return <Navigate to="/route" replace />;
  return children;
};

const RouteByPhase = () => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  const p = user.phase;
  if (p === "WELCOME") return <Navigate to="/welcome" replace />;
  if (p === "PREFERENCES") return <Navigate to="/preferences" replace />;
  if (p === "CALIBRATION") return <Navigate to="/calibration" replace />;
  if (p === "GAMES") return <Navigate to="/games" replace />;
  if (p === "PHOTOS") return <Navigate to="/photos" replace />;
  if (p === "FACE") return <Navigate to="/face-scan" replace />;
  if (p === "HOLD") return <Navigate to="/hold" replace />;
  return <Navigate to="/app/match" replace />;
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
      <Routes location={location} key={location.pathname.split("/").slice(0,3).join("/")}>
        <Route path="/" element={<Faded><Mandate /></Faded>} />
        <Route path="/login" element={<RedirectIfAuthed><Faded><Auth mode="login" /></Faded></RedirectIfAuthed>} />
        <Route path="/register" element={<RedirectIfAuthed><Faded><Auth mode="register" /></Faded></RedirectIfAuthed>} />

        <Route path="/route" element={<RouteByPhase />} />
        <Route path="/welcome" element={<RequireAuth><Faded><Welcome /></Faded></RequireAuth>} />
        <Route path="/preferences" element={<RequireAuth><Faded><Preferences /></Faded></RequireAuth>} />
        <Route path="/calibration" element={<RequireAuth><Faded><Calibration /></Faded></RequireAuth>} />
        <Route path="/games" element={<RequireAuth><Faded><Games /></Faded></RequireAuth>} />
        <Route path="/photos" element={<RequireAuth><Faded><PhotoStep /></Faded></RequireAuth>} />
        <Route path="/face-scan" element={<RequireAuth><Faded><FaceScan /></Faded></RequireAuth>} />
        <Route path="/hold" element={<RequireAuth><Faded><Hold /></Faded></RequireAuth>} />

        <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<Navigate to="/app/match" replace />} />
          <Route path="match" element={<MatchTab />} />
          <Route path="apex" element={<ApexTab />} />
          <Route path="system" element={<SystemTab />} />
          <Route path="profile" element={<ProfileTab />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
};

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}

export default App;
