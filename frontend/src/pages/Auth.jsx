import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

function formatErr(detail) {
  if (!detail) return "Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(e => e?.msg || JSON.stringify(e)).join(" ");
  return String(detail);
}

export default function Auth({ mode = "login" }) {
  const isLogin = mode === "login";
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isLogin) await login(email, password);
      else await register(email, password, name);
      navigate(isLogin ? "/route" : "/welcome");
    } catch (err) {
      setError(formatErr(err.response?.data?.detail) || err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-mark">TETHER</div>
          <div className="auth-brand-sub">
            {isLogin ? "RETURN TO THE SYSTEM" : "ENTER THE SYSTEM"}
          </div>
        </div>

        <form onSubmit={submit} className="auth-form">
          {!isLogin && (
            <div className="field">
              <label className="field-label">NAME</label>
              <input
                className="field-input"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                data-testid="auth-input-name"
              />
            </div>
          )}
          <div className="field">
            <label className="field-label">EMAIL</label>
            <input
              className="field-input"
              type="email"
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              data-testid="auth-input-email"
            />
          </div>
          <div className="field">
            <label className="field-label">PASSWORD</label>
            <input
              className="field-input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              data-testid="auth-input-password"
            />
          </div>

          {error && <div className="auth-error" data-testid="auth-error">{error}</div>}

          <button
            type="submit"
            className="primary-action"
            disabled={busy}
            data-testid="auth-submit"
          >
            {busy ? "…" : isLogin ? "SIGN IN" : "CREATE ACCOUNT"}
          </button>
        </form>

        <div className="auth-switch">
          {isLogin ? (
            <>NEW HERE? <Link to="/register" data-testid="auth-switch-register">CREATE ACCOUNT</Link></>
          ) : (
            <>ALREADY ENROLLED? <Link to="/login" data-testid="auth-switch-login">SIGN IN</Link></>
          )}
        </div>
      </div>
    </div>
  );
}
