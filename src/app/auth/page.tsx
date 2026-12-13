"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function AuthPage() {
  const router = useRouter();
  const { refreshUser, showToast } = useApp();

  // Register state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regTerms, setRegTerms] = useState(true);
  const [regError, setRegError] = useState("");
  const [regBusy, setRegBusy] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // Verify / Reset state
  const [verifyCode, setVerifyCode] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetMessage, setResetMessage] = useState("");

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
        body: JSON.stringify({
          displayName: regName,
          email: regEmail,
          password: regPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRegError(json.error ?? "Could not create account.");
        return;
      }
      await refreshUser();
      showToast("Account created! Let's pick your clubs.");
      router.push("/onboarding");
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
        setLoginError(json.error ?? "Demo login failed");
      }
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleReset(withPassword: boolean) {
    setResetMessage("");
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: resetEmail,
        newPassword: withPassword ? resetNewPass : undefined,
      }),
    });
    const json = await res.json();
    setResetMessage(json.message ?? json.error ?? "Updated");
  }

  return (
    <main
      className="tl-main"
      style={{
        maxWidth: 1080,
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
        gap: 24,
      }}
    >
      {/* Create Free Account */}
      <form
        onSubmit={handleRegister}
        className="tl-card"
        style={{
          padding: 30,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <span style={{ position: "absolute", top: 0, left: 0, right: 0, height: 5, background: "var(--lime)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              background: "var(--lime)",
              color: "#0B0F0E",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <UserPlus size={22} aria-hidden="true" />
          </span>
          <h1 className="tl-h1" style={{ fontSize: 34 }}>CREATE FREE ACCOUNT</h1>
        </div>
        <p style={{ margin: 0, color: "var(--text-muted)" }}>
          Goal alerts, followed clubs, multiview and chat. Takes under a minute.
        </p>

        <label className="tl-label">
          Display name
          <input
            type="text"
            required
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
          Password (at least 8 characters)
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="tl-input"
            value={regPassword}
            onChange={(e) => setRegPassword(e.target.value)}
          />
        </label>

        <label style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 40, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={regTerms}
            onChange={(e) => setRegTerms(e.target.checked)}
            style={{ width: 20, height: 20 }}
          />
          <span>
            I accept the <Link href="/legal?tab=Terms">terms and privacy policy</Link>
          </span>
        </label>

        {regError && (
          <span
            role="alert"
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              background: "rgba(255,107,74,0.12)",
              color: "#FFB4A3",
              fontSize: 14,
            }}
          >
            {regError}
          </span>
        )}

        <button type="submit" disabled={regBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 52 }}>
          {regBusy ? "Creating account…" : "Create account"}
        </button>
        <Link href="/" style={{ textAlign: "center", fontWeight: 600 }}>
          Keep watching as a guest
        </Link>
      </form>

      {/* Log in & Verify */}
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <form onSubmit={handleLogin} className="tl-card" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tl-h2" style={{ fontSize: 34 }}>LOG IN</h2>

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
            <span
              role="alert"
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                background: "rgba(255,107,74,0.12)",
                color: "#FFB4A3",
                fontSize: 14,
              }}
            >
              {loginError}
            </span>
          )}

          <button type="submit" disabled={loginBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 52 }}>
            {loginBusy ? "Logging in…" : "Log in"}
          </button>

          <div
            style={{
              padding: 14,
              borderRadius: 14,
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
              Quick demo accounts:
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                className="tl-btn tl-btn-secondary"
                style={{ minHeight: 38, padding: "0 14px", fontSize: 13 }}
                onClick={() => fillAndLogin("ifeanyi@touchline.tv", "touchline123")}
              >
                Member (Ifeanyi)
              </button>
              <button
                type="button"
                className="tl-btn tl-btn-secondary"
                style={{ minHeight: 38, padding: "0 14px", fontSize: 13, borderColor: "var(--gold)", color: "var(--gold)" }}
                onClick={() => fillAndLogin("admin@touchline.tv", "admin123")}
              >
                Staff Admin
              </button>
            </div>
          </div>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast("Verification code confirmed");
            router.push("/onboarding");
          }}
          className="tl-card"
          style={{ padding: 28, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <h2 className="tl-h2" style={{ fontSize: 28 }}>VERIFY IT&apos;S YOU</h2>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Enter the 6-digit code if requested for sensitive changes.
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            className="tl-input"
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value)}
            style={{
              minHeight: 62,
              textAlign: "center",
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: 32,
              letterSpacing: "0.4em",
            }}
          />
          <button type="submit" className="tl-btn tl-btn-secondary">
            Verify
          </button>
        </form>
      </div>

      {/* Reset Password */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleReset(true);
        }}
        className="tl-card"
        style={{
          gridColumn: "1 / -1",
          padding: 28,
          display: "flex",
          flexWrap: "wrap",
          gap: "16px 20px",
          alignItems: "flex-end",
        }}
      >
        <div style={{ flex: "1 1 260px" }}>
          <h2 className="tl-h2" style={{ fontSize: 28 }}>RESET PASSWORD</h2>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)" }}>
            Enter your account email and a new password to update credentials.
          </p>
        </div>
        <label className="tl-label" style={{ flex: "1 1 220px" }}>
          Email address
          <input
            type="email"
            className="tl-input"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="tl-btn tl-btn-primary"
          onClick={() => handleReset(false)}
        >
          Send reset link
        </button>
        <label className="tl-label" style={{ flex: "1 1 220px" }}>
          New password
          <input
            type="password"
            className="tl-input"
            value={resetNewPass}
            onChange={(e) => setResetNewPass(e.target.value)}
          />
        </label>
        <button type="submit" className="tl-btn tl-btn-secondary">
          Save new password
        </button>
        {resetMessage && (
          <p style={{ width: "100%", margin: 0, color: "var(--lime)", fontWeight: 600 }}>
            {resetMessage}
          </p>
        )}
      </form>
    </main>
  );
}
