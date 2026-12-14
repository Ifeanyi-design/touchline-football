"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";

function ToggleBtn({
  on,
  onClick,
}: {
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        minWidth: 96,
        minHeight: 42,
        padding: "0 14px",
        borderRadius: 10,
        border: `1px solid ${on ? "var(--lime)" : "var(--border-strong)"}`,
        background: on ? "var(--lime)" : "var(--bg)",
        color: on ? "#0B0F0E" : "var(--text)",
        fontWeight: 700,
        cursor: "pointer",
      }}
    >
      {on ? "On" : "Off"}
    </button>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const {
    user,
    setUser,
    refreshUser,
    spoilerFree,
    dataSaver,
    commentaryLang,
    captionsEnabled,
    setPlayerPreference,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [editingName, setEditingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const [deletePassword, setDeletePassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  if (!user) {
    return (
      <main className="tl-main tl-main-narrow">
        <div className="tl-card" style={{ padding: 36, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
          <h1 className="tl-h1">SETTINGS</h1>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Sign in to manage profile details, playback defaults, notifications, and billing.
          </p>
          <Link href="/auth?mode=login" className="tl-btn tl-btn-primary">
            Log in
          </Link>
        </div>
      </main>
    );
  }

  async function patchSetting(patch: Record<string, unknown>, label: string) {
    const res = await fetch("/api/user/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await refreshUser();
      showToast(label);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    showToast("Logged out");
    router.push("/");
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    setPasswordBusy(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPasswordError(json.error ?? "Could not update the password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      showToast(json.message ?? "Password updated");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteError("");
    const res = await fetch("/api/user/settings", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: deletePassword }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setUser(null);
      showToast("Account deleted");
      router.push("/");
      return;
    }
    setDeleteError(json.error ?? "Could not delete the account.");
  }

  return (
    <main className="tl-main tl-main-narrow">
      <h1 className="tl-h1">SETTINGS</h1>

      {/* Profile */}
      <section className="tl-card" style={{ padding: "8px 22px" }}>
        <h2 className="tl-h2" style={{ fontSize: 24, padding: "12px 0" }}>PROFILE</h2>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 68, borderTop: "1px solid var(--border)", flexWrap: "wrap", padding: "8px 0" }}>
          <div>
            <strong>Display name</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
              {editingName ? "Update your name shown in chat & comments" : user.displayName}
            </div>
          </div>
          {editingName ? (
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                className="tl-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                style={{ width: 180, minHeight: 40 }}
              />
              <button
                type="button"
                className="tl-btn tl-btn-primary"
                style={{ minHeight: 40 }}
                onClick={async () => {
                  await patchSetting({ displayName }, "Display name updated");
                  setEditingName(false);
                }}
              >
                Save
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              style={{ minHeight: 40 }}
              onClick={() => {
                setDisplayName(user.displayName);
                setEditingName(true);
              }}
            >
              Edit
            </button>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Email</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{user.email}</div>
          </div>
          <span style={{ color: "var(--text-muted)", fontSize: 14 }}>Verified</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Follows &amp; clubs</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Personalise your clubs and leagues</div>
          </div>
          <Link href="/onboarding" className="tl-btn tl-btn-secondary" style={{ minHeight: 40 }}>
            Change
          </Link>
        </div>
      </section>

      {/* Watching */}
      <section className="tl-card" style={{ padding: "8px 22px" }}>
        <h2 className="tl-h2" style={{ fontSize: 24, padding: "12px 0" }}>WATCHING</h2>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Data saver</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Lower video quality on mobile data</div>
          </div>
          <ToggleBtn
            on={dataSaver}
            onClick={() => {
              setPlayerPreference({ dataSaver: !dataSaver });
              showToast(`Data saver ${!dataSaver ? "enabled" : "disabled"}`);
            }}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Spoiler-free mode</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Hide scores on replays and catch-up cards</div>
          </div>
          <ToggleBtn
            on={spoilerFree}
            onClick={() => {
              setPlayerPreference({ spoilerFree: !spoilerFree });
              showToast(`Spoiler-free mode ${!spoilerFree ? "on" : "off"}`);
            }}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Commentary language</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Default audio track</div>
          </div>
          <select
            aria-label="Commentary language"
            className="tl-select"
            style={{ width: 150, minHeight: 42 }}
            value={commentaryLang}
            onChange={(e) => {
              setPlayerPreference({ commentaryLang: e.target.value });
              showToast(`Commentary set to ${e.target.value}`);
            }}
          >
            {["English", "Pidgin", "Hausa", "Yoruba", "Igbo", "Crowd only"].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Captions</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Show live captions when available</div>
          </div>
          <ToggleBtn
            on={captionsEnabled}
            onClick={() => {
              setPlayerPreference({ captionsEnabled: !captionsEnabled });
              showToast(`Captions ${!captionsEnabled ? "enabled" : "disabled"}`);
            }}
          />
        </div>
      </section>

      {/* Notifications */}
      <section className="tl-card" style={{ padding: "8px 22px" }}>
        <h2 className="tl-h2" style={{ fontSize: 24, padding: "12px 0" }}>NOTIFICATIONS</h2>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Goal alerts</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>For followed clubs</div>
          </div>
          <ToggleBtn
            on={user.goalAlerts}
            onClick={() =>
              patchSetting({ goalAlerts: !user.goalAlerts }, "Goal alerts updated")
            }
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 64, borderTop: "1px solid var(--border)" }}>
          <div>
            <strong>Kick-off reminders</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>15 minutes before start</div>
          </div>
          <ToggleBtn
            on={user.kickoffReminders}
            onClick={() =>
              patchSetting(
                { kickoffReminders: !user.kickoffReminders },
                "Kick-off reminders updated"
              )
            }
          />
        </div>
      </section>

      {/* Security */}
      <section className="tl-card" style={{ padding: "8px 22px 22px" }}>
        <h2 className="tl-h2" style={{ fontSize: 24, padding: "12px 0" }}>SECURITY</h2>
        <form onSubmit={handlePasswordChange} style={{ display: "flex", flexDirection: "column", gap: 12, borderTop: "1px solid var(--border)", paddingTop: 16 }}>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
            Changing your password signs out every other device. Your current password is required.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 12 }}>
            <label className="tl-label">
              Current password
              <input
                type="password"
                required
                autoComplete="current-password"
                className="tl-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </label>
            <label className="tl-label">
              New password
              <input
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                className="tl-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
          </div>
          {passwordError && (
            <span role="alert" style={{ color: "var(--coral-soft)", fontSize: 14 }}>
              {passwordError}
            </span>
          )}
          <div>
            <button type="submit" disabled={passwordBusy} className="tl-btn tl-btn-primary" style={{ minHeight: 44 }}>
              {passwordBusy ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </section>

      {/* Plan */}
      <section className="tl-card" style={{ padding: "8px 22px" }}>
        <h2 className="tl-h2" style={{ fontSize: 24, padding: "12px 0" }}>PLAN</h2>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 68, borderTop: "1px solid var(--border)", flexWrap: "wrap" }}>
          <div>
            <strong>Current plan: {user.plan === "premium" ? "Touchline Premium" : "Free"}</strong>
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
              {user.plan === "premium"
                ? "Premium access is active on this account."
                : "Billing is not enabled yet — you can request Premium and staff will activate it."}
            </div>
          </div>
          <Link href="/plans" className="tl-btn tl-btn-secondary" style={{ minHeight: 40 }}>
            {user.plan === "premium" ? "About plans" : "Request Premium"}
          </Link>
        </div>
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <button type="button" className="tl-btn tl-btn-secondary" onClick={handleLogout}>
          Log out
        </button>
        <button
          type="button"
          className="tl-btn tl-btn-ghost"
          style={{ borderColor: "var(--coral)", color: "var(--coral-soft)" }}
          onClick={() => setConfirmDelete((value) => !value)}
        >
          {confirmDelete ? "Cancel deletion" : "Delete account"}
        </button>
      </div>

      {confirmDelete && (
        <section className="tl-card tl-card-pad" style={{ borderColor: "var(--coral)", display: "flex", flexDirection: "column", gap: 12 }}>
          <strong>Delete your account permanently?</strong>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
            This removes your profile, follows, library and chat history. It cannot be undone. Enter your password to
            confirm.
          </p>
          <label className="tl-label" style={{ maxWidth: 320 }}>
            Password
            <input
              type="password"
              autoComplete="current-password"
              className="tl-input"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </label>
          {deleteError && (
            <span role="alert" style={{ color: "var(--coral-soft)", fontSize: 14 }}>
              {deleteError}
            </span>
          )}
          <div>
            <button
              type="button"
              className="tl-btn tl-btn-danger"
              disabled={deletePassword.length === 0}
              onClick={handleDeleteAccount}
            >
              Delete my account
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
