"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";

const INTROS: Record<string, string> = {
  About:
    "Touchline shows live football, match centres, standings and highlights with permission from rights holders. Free to browse, free to watch where licensed.",
  Terms:
    "By using Touchline you agree to abide by fair-use guidelines, community chat conduct, and regional broadcast licensing.",
  Privacy:
    "We collect only the account details, followed clubs, and playback preferences needed to personalise Touchline. Delete your account anytime in Settings.",
  Cookies:
    "Touchline uses essential session cookies for authentication and local preferences for spoiler-free playback.",
  "Broadcast rights and takedowns":
    "If you hold official broadcast rights to a match and see an unauthorised stream, send a takedown notice below and our staff console flags it immediately.",
  "Apply to broadcast":
    "Leagues, federations and clubs can apply to stream on Touchline. We verify licence documentation before any stream goes live.",
  Contact:
    "Email support@touchline.tv or submit a problem anytime via the Help centre.",
};

function LegalInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validTabs = Object.keys(INTROS);
  const [tab, setTab] = useState(
    initialTab && validTabs.includes(initialTab) ? initialTab : "About"
  );
  const { showToast } = useApp();

  const [rightsOrg, setRightsOrg] = useState("");
  const [rightsUrl, setRightsUrl] = useState("");
  const [applyOrg, setApplyOrg] = useState("");
  const [applyEmail, setApplyEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitForm(
    e: React.FormEvent,
    kind: "takedown" | "broadcast_application",
    targetLabel: string,
    reason: string,
    details: string
  ) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, targetLabel, reason, details }),
      });
      if (res.ok) {
        showToast(
          kind === "takedown"
            ? "Takedown request logged for immediate staff review"
            : "Broadcast application received"
        );
        setRightsOrg("");
        setRightsUrl("");
        setApplyOrg("");
        setApplyEmail("");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tl-main tl-main-narrow">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {validTabs.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            className="tl-pill-tab"
            style={{
              border: `1px solid ${tab === t ? "var(--lime)" : "var(--border)"}`,
              background: tab === t ? "var(--lime)" : "var(--surface)",
              color: tab === t ? "#0B0F0E" : "var(--text)",
            }}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <h1 className="tl-h1">{tab.toUpperCase()}</h1>
      <p style={{ margin: 0, fontSize: 18, color: "#DDE5E1", lineHeight: 1.6 }}>
        {INTROS[tab]}
      </p>

      {tab === "Broadcast rights and takedowns" && (
        <form
          onSubmit={(e) =>
            submitForm(
              e,
              "takedown",
              rightsUrl,
              `Takedown from ${rightsOrg}`,
              "Rights holder submission via Legal page"
            )
          }
          className="tl-card"
          style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14, maxWidth: 600 }}
        >
          <h2 className="tl-h2" style={{ fontSize: 26 }}>REQUEST A TAKEDOWN</h2>
          <label className="tl-label">
            Rights holder name
            <input
              type="text"
              required
              className="tl-input"
              value={rightsOrg}
              onChange={(e) => setRightsOrg(e.target.value)}
            />
          </label>
          <label className="tl-label">
            Link to stream on Touchline
            <input
              type="text"
              required
              className="tl-input"
              value={rightsUrl}
              onChange={(e) => setRightsUrl(e.target.value)}
              placeholder="/watch/..."
            />
          </label>
          <div>
            <button type="submit" disabled={busy} className="tl-btn tl-btn-primary">
              {busy ? "Sending…" : "Send takedown notice"}
            </button>
          </div>
        </form>
      )}

      {tab === "Apply to broadcast" && (
        <form
          onSubmit={(e) =>
            submitForm(
              e,
              "broadcast_application",
              applyOrg,
              `Broadcast application (${applyEmail})`,
              "League/club partner request"
            )
          }
          className="tl-card"
          style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14, maxWidth: 600 }}
        >
          <h2 className="tl-h2" style={{ fontSize: 26 }}>APPLY TO BROADCAST</h2>
          <label className="tl-label">
            League or club name
            <input
              type="text"
              required
              className="tl-input"
              value={applyOrg}
              onChange={(e) => setApplyOrg(e.target.value)}
            />
          </label>
          <label className="tl-label">
            Contact email
            <input
              type="email"
              required
              className="tl-input"
              value={applyEmail}
              onChange={(e) => setApplyEmail(e.target.value)}
            />
          </label>
          <div>
            <button type="submit" disabled={busy} className="tl-btn tl-btn-primary">
              {busy ? "Sending…" : "Send application"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

export default function LegalPage() {
  return (
    <Suspense fallback={<main className="tl-main tl-main-narrow">Loading…</main>}>
      <LegalInner />
    </Suspense>
  );
}
