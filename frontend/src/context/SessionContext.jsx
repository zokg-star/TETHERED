import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";

const SessionContext = createContext(null);

const STORAGE_KEY = "tether_session_id";

export const SessionProvider = ({ children }) => {
  const [sessionId, setSessionId] = useState(() => localStorage.getItem(STORAGE_KEY));
  const [session, setSession] = useState(null);
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!sessionId) return null;
    try {
      const s = await api.getSession(sessionId);
      setSession(s);
      if (s.assigned_match_id) {
        try {
          const m = await api.getMatch(sessionId);
          setMatch(m);
        } catch (_) { /* match not assigned yet */ }
      }
      return s;
    } catch (e) {
      // Session invalid — purge
      localStorage.removeItem(STORAGE_KEY);
      setSessionId(null);
      setSession(null);
      return null;
    }
  }, [sessionId]);

  useEffect(() => { refresh(); }, [refresh]);

  const initialize = async () => {
    setLoading(true);
    const s = await api.createSession();
    localStorage.setItem(STORAGE_KEY, s.id);
    setSessionId(s.id);
    setSession(s);
    setLoading(false);
    return s;
  };

  const update = async (payload) => {
    if (!sessionId) return null;
    const s = await api.updateSession(sessionId, payload);
    setSession(s);
    return s;
  };

  const assignMatch = async () => {
    if (!sessionId) return null;
    const m = await api.assignMatch(sessionId);
    setMatch(m);
    await refresh();
    return m;
  };

  const synchronize = async () => {
    if (!sessionId) return null;
    const s = await api.synchronize(sessionId);
    setSession(s);
    return s;
  };

  const upgradeApex = async () => {
    if (!sessionId) return null;
    const s = await api.upgradeApex(sessionId);
    setSession(s);
    return s;
  };

  const reset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSessionId(null);
    setSession(null);
    setMatch(null);
  };

  return (
    <SessionContext.Provider value={{
      sessionId, session, match, loading,
      initialize, update, assignMatch, synchronize, upgradeApex, refresh, reset,
    }}>
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = () => {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
};
