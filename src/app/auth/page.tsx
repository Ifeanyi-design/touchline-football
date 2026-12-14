"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, LogIn, UserPlus } from "lucide-react";
import { useApp } from "@/components/AppProvider";

type Mode = "login" | "register" | "reset";

function AuthScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshUser, showToast } = useApp();

  const initialMode = ((): Mode => {
    const requested = params.get("mode");
    if (requested === "register" || requested === "reset" || requested === "login") return requested;
    return params.get("token") ? "reset" : "login";
  })();

  const [mode, setMode] = useState<Mode>(initialMode);

  // Register
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regTerms, setRegTerms] = useState(true);
  const [regError, setRegError] = useState("");
  const [regBusy, setRegBusy] = useState(false);

  // Login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // Reset
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState(params.get("token") ?? "");
  const [resetPassword, setResetPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [devLink, setDevLink] = useState("");

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegError("");
    if (!regTerms) {
      setRegError("Please accept the terms and privacy policy.");
      return;
    }
    setRegBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: regName, email: regEmail, password: regPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRegError(json.error ?? "Could not create the account.");
        return;
      }
      await refreshUser();
      showToast("Account created — pick your clubs next.");
      router.push("/onboarding");
    } catch {
      setRegError("Network error. Please try again.");
    } finally {
      setRegBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoginBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error ?? "Sign-in failed.");
        return;
      }
      await refreshUser();
      showToast(`Welcome back, ${json.user.displayName}`);
      router.push(json.user.role === "admin" ? "/admin" : "/my-touchline");
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function fillAndLogin(email: string, password: string) {
    setLoginEmail(email);
    setLoginPassword(password);
    setLoginError("");
    setLoginBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (res.ok) {
        await refreshUser();
        showToast(`Signed in as ${json.user.displayName}`);
        router.push(json.user.role === "admin" ? "/admin" : "/my-touchline");
      } else {
        setLoginError(json.error ?? "Demo sign-in failed.");
      }
    } finally {
      setLoginBusy(false);
    }
  }

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    setResetError("");
    setResetMessage("");
    setDevLink("");
    setResetBusy(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(json.error ?? "Could not start the reset.");
        return;
      }
      setResetMessage(json.message);
      if (json.devResetUrl) setDevLink(json.devResetUrl);
      if (json.emailDelivered === false && !json.devResetUrl) {
        setResetError(
          "Email delivery is not configured on this deployment, so no message was sent. Ask an administrator to reset it for you."
        );
      }
    } catch {
      setResetError("Network error. Please try again.");
    } finally {
      setResetBusy(false);
    }
  }

  async function confirmReset(e: React.FormEvent) {
    e.preventDefault();
    setResetError("");
    setResetMessage("");
    setResetBusy(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, newPassword: resetPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(json.error ?? "Could not update the password.");
        return;
      }
      setResetMessage(json.message);
      setResetPassword("");
      setResetToken("");
      showToast("Password updated — sign in with the new one.");
      setMode("login");
    } catch {
      setResetError("Network error. Please try again.");
    } finally {
      setResetBusy(false);
    }
  }

  const alertStyle: React.CSSProperties = {
    padding: "10px 14px",
    borderRadius: 12,
    background: "rgba(255,107,74,0.12)",
    color: "#FFB4A3",
    fontSize: 14,
  };

  return (
    <main className="tl-auth-grid">
      <section className="tl-auth-aside">
        <h1 className="tl-h1" style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
          ONE ACCOUNT. EVERY MATCH.
        </h1>
        <p style={{ color: "var(--text-muted)", margin: 0, fontSize: 17 }}>
          Follow clubs, get goal alerts, set kick-off reminders and keep a watch history across every competition.
        </p>
        <ul className="tl-auth-list">
          {[
            "Goal alerts for the clubs you follow",
            "Kick-off reminders in your time zone",
            "Live match chat and fan polls",
            "Saved highlights and watch history",
          ].map((item) => (
            <li key={item}>
              <span className="tl-auth-tick" aria-hidden="true">
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>
        <Link href="/fixtures" className="tl-btn tl-btn-secondary" style={{ alignSelf: "flex-start" }}>
          Browse fixtures as a guest
        </Link>
      </section>

      <section className="tl-auth-panel">
        <div className="tl-pill-tabs" role="tablist" aria-label="Account action">
          {(
            [
              ["login", "Log in"],
              ["register", "Create account"],
              ["reset", "Reset password"],
            ] as Array<[Mode, string]>
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              className="tl-pill-tab"
              onClick={() => {
                setMode(value);
                setResetError("");
                setResetMessage("");
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "login" && (
          <form onSubmit={handleLogin} className="tl-card tl-card-pad tl-auth-form">
            <h2 className="tl-h2" style={{ fontSize: 28 }}>
              <LogIn size={20} aria-hidden="true" /> LOG IN
            </h2>

            <label className="tl-label">
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                className="tl-input"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />
            </label>

            <label className="tl-label">
              Password
              <input
                type="password"
                required
                autoComplete="current-password"
                aria-invalid={Boolean(loginError)}
                className="tl-input"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </label>

            {loginError && (
              <span role="alert" style={alertStyle}>
                {loginError}
              </span>
            )}

            <button type="submit" disabled={loginBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 52 }}>
              {loginBusy ? "Logging in…" : "Log in"}
            </button>

            <button
              type="button"
              onClick={() => setMode("reset")}
              style={{ background: "none", border: 0, color: "var(--text-muted)", fontSize: 14, cursor: "pointer", padding: 0 }}
            >
              Forgot your password?
            </button>

            <div className="tl-demo-box">
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Demo accounts</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="tl-btn tl-btn-secondary"
                  style={{ minHeight: 38, padding: "0 14px", fontSize: 13 }}
                  onClick={() => fillAndLogin("ifeanyi@touchline.tv", "touchline123")}
                >
                  Member
                </button>
                <button
                  type="button"
                  className="tl-btn tl-btn-secondary"
                  style={{ minHeight: 38, padding: "0 14px", fontSize: 13, borderColor: "var(--gold)", color: "var(--gold)" }}
                  onClick={() => fillAndLogin("admin@touchline.tv", "admin123")}
                >
                  Staff admin
                </button>
              </div>
            </div>
          </form>
        )}

        {mode === "register" && (
          <form onSubmit={handleRegister} className="tl-card tl-card-pad tl-auth-form">
            <h2 className="tl-h2" style={{ fontSize: 28 }}>
              <UserPlus size={20} aria-hidden="true" /> CREATE ACCOUNT
            </h2>

            <label className="tl-label">
              Display name
              <input
                type="text"
                required
                autoComplete="nickname"
                className="tl-input"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Chinedu"
              />
            </label>

            <label className="tl-label">
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                className="tl-input"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label className="tl-label">
              Password
              <input
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                className="tl-input"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
              />
              <span style={{ fontSize: 12, fontWeight: 400, color: "var(--text-muted)" }}>
                At least 10 characters, with a letter and a number.
              </span>
            </label>

            <label className="tl-check-pill" style={{ justifyContent: "flex-start" }}>
              <input type="checkbox" checked={regTerms} onChange={(e) => setRegTerms(e.target.checked)} />
              <span>
                I accept the <Link href="/legal?tab=Terms">terms and privacy policy</Link>
              </span>
            </label>

            {regError && (
              <span role="alert" style={alertStyle}>
                {regError}
              </span>
            )}

            <button type="submit" disabled={regBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 52 }}>
              {regBusy ? "Creating account…" : "Create account"}
            </button>
          </form>
        )}

        {mode === "reset" && (
          <div className="tl-card tl-card-pad tl-auth-form">
            <h2 className="tl-h2" style={{ fontSize: 28 }}>
              <KeyRound size={20} aria-hidden="true" /> RESET PASSWORD
            </h2>

            {resetToken ? (
              <form onSubmit={confirmReset} className="tl-auth-form" style={{ gap: 14 }}>
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Choose a new password for your account. The link works once and expires after 30 minutes.
                </p>
                <label className="tl-label">
                  New password
                  <input
                    type="password"
                    required
                    minLength={10}
                    autoComplete="new-password"
                    className="tl-input"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                  />
                </label>
                {resetError && (
                  <span role="alert" style={alertStyle}>
                    {resetError}
                  </span>
                )}
                <button type="submit" disabled={resetBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 52 }}>
                  {resetBusy ? "Saving…" : "Save new password"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetToken("");
                    setResetMessage("");
                  }}
                  style={{ background: "none", border: 0, color: "var(--text-muted)", fontSize: 14, cursor: "pointer", padding: 0 }}
                >
                  Use a different account
                </button>
              </form>
            ) : (
              <form onSubmit={requestReset} className="tl-auth-form" style={{ gap: 14 }}>
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Enter the email on your account and we will send a single-use link.
                </p>
                <label className="tl-label">
                  Email address
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    className="tl-input"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                  />
                </label>
                {resetError && (
                  <span role="alert" style={alertStyle}>
                    {resetError}
                  </span>
                )}
                {resetMessage && (
                  <span role="status" style={{ color: "var(--lime)", fontSize: 14, fontWeight: 600 }}>
                    {resetMessage}
                  </span>
                )}
                {devLink && (
                  <a href={devLink} className="tl-btn tl-btn-secondary" style={{ fontSize: 13 }}>
                    Open the reset link (local development)
                  </a>
                )}
                <button type="submit" disabled={resetBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 52 }}>
                  {resetBusy ? "Sending…" : "Send reset link"}
                </button>
              </form>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <main className="tl-auth-grid">
          <div className="tl-skeleton" style={{ minHeight: 320 }} />
          <div className="tl-skeleton" style={{ minHeight: 420 }} />
        </main>
      }
    >
      <AuthScreen />
    </Suspense>
  );
}
