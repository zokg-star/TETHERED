import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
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
      localStorage.removeItem(STORAGE_KEY);
      setSessionId(null);
      setSession(null);
      return null;
    }
  }, [sessionId]);

  useEffect(() => { refresh(); }, [refresh]);

  const initialize = useCallback(async () => {
    setLoading(true);
    const s = await api.createSession();
    localStorage.setItem(STORAGE_KEY, s.id);
    setSessionId(s.id);
    setSession(s);
    setLoading(false);
    return s;
  }, []);

  const update = useCallback(async (payload) => {
    const id = localStorage.getItem(STORAGE_KEY);
    if (!id) return null;
    const s = await api.updateSession(id, payload);
    setSession(s);
    return s;
  }, []);

  const assignMatch = useCallback(async () => {
    const id = localStorage.getItem(STORAGE_KEY);
    if (!id) return null;
    const m = await api.assignMatch(id);
    setMatch(m);
    const s = await api.getSession(id);
    setSession(s);
    return m;
  }, []);

  const synchronize = useCallback(async () => {
    const id = localStorage.getItem(STORAGE_KEY);
    if (!id) return null;
    const s = await api.synchronize(id);
    setSession(s);
    return s;
  }, []);

  const upgradeApex = useCallback(async () => {
    const id = localStorage.getItem(STORAGE_KEY);
    if (!id) return null;
    const s = await api.upgradeApex(id);
    setSession(s);
    return s;
  }, []);

  const reset = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSessionId(null);
    setSession(null);
    setMatch(null);
  }, []);

  const value = useMemo(() => ({
    sessionId, session, match, loading,
    initialize, update, assignMatch, synchronize, upgradeApex, refresh, reset,
  }), [sessionId, session, match, loading, initialize, update, assignMatch, synchronize, upgradeApex, refresh, reset]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export const useSession = () => {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
};
