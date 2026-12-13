"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminGate } from "@/components/AdminShell";
import { useApp } from "@/components/AppProvider";

export default function AdminMatchesPage() {
  const router = useRouter();
  const { showToast } = useApp();

  const [homeName, setHomeName] = useState("");
  const [awayName, setAwayName] = useState("");
  const [competitionName, setCompetitionName] = useState("English Premier League");
  const [streamSource, setStreamSource] = useState("Touchline Broadcast Feed");
  const [streamEmbedUrl, setStreamEmbedUrl] = useState("");
  const [accessTier, setAccessTier] = useState<"free" | "account" | "premium">("free");
  const [allowedRegions, setAllowedRegions] = useState("Nigeria, Ghana, Global");
  const [rightsHolder, setRightsHolder] = useState("");
  const [rightsCleared, setRightsCleared] = useState(false);
  const [busy, setBusy] = useState(false);

  async function createMatch(status: "live" | "upcoming") {
    if (!homeName.trim() || !awayName.trim() || !rightsHolder.trim()) {
      showToast("Fill in clubs and rights holder before creating", "coral");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homeName,
          awayName,
          competitionName,
          status,
          streamSource,
          streamEmbedUrl: streamEmbedUrl || null,
          accessTier,
          allowedRegions,
          rightsHolder,
          rightsCleared,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error ?? "Failed to create match", "coral");
        return;
      }
      showToast(`Match created: ${homeName} v ${awayName}`);
      router.push(`/watch/${json.match.id}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminGate>
      <h1 className="tl-h1">NEW MATCH AND STREAM</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
        <div style={{ flex: "999 1 480px", display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>1. MATCH DETAILS</strong>
            <label className="tl-label">
              Home club
              <input
                type="text"
                className="tl-input"
                value={homeName}
                onChange={(e) => setHomeName(e.target.value)}
                placeholder="e.g. Enyimba FC"
              />
            </label>
            <label className="tl-label">
              Away club
              <input
                type="text"
                className="tl-input"
                value={awayName}
                onChange={(e) => setAwayName(e.target.value)}
                placeholder="e.g. Remo Stars"
              />
            </label>
            <label className="tl-label">
              Competition
              <input
                type="text"
                className="tl-input"
                value={competitionName}
                onChange={(e) => setCompetitionName(e.target.value)}
              />
            </label>
          </section>

          <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>2. STREAM SOURCE</strong>
            <label className="tl-label">
              Source label
              <input
                type="text"
                className="tl-input"
                value={streamSource}
                onChange={(e) => setStreamSource(e.target.value)}
              />
            </label>
            <label className="tl-label">
              Optional external stream embed URL (HLS / SportSRC)
              <input
                type="url"
                className="tl-input"
                value={streamEmbedUrl}
                onChange={(e) => setStreamEmbedUrl(e.target.value)}
                placeholder="https://..."
              />
            </label>
          </section>

          <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>3. WHO CAN WATCH</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {(
                [
                  ["free", "Free for everyone"],
                  ["account", "Account needed"],
                  ["premium", "Premium"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={accessTier === key}
                  className="tl-pill-tab"
                  onClick={() => setAccessTier(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="tl-label">
              Allowed regions
              <input
                type="text"
                className="tl-input"
                value={allowedRegions}
                onChange={(e) => setAllowedRegions(e.target.value)}
              />
            </label>
          </section>

          <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>
              4. RIGHTS (REQUIRED BEFORE GOING LIVE)
            </strong>
            <label className="tl-label">
              Rights holder
              <input
                type="text"
                className="tl-input"
                value={rightsHolder}
                onChange={(e) => setRightsHolder(e.target.value)}
                placeholder="Name of league, club or broadcaster"
              />
            </label>
            <label style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={rightsCleared}
                onChange={(e) => setRightsCleared(e.target.checked)}
              />
              <span>I confirm we hold permission to stream this match in the regions above</span>
            </label>
          </section>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              disabled={busy}
              className="tl-btn tl-btn-primary"
              onClick={() => createMatch("live")}
            >
              {busy ? "Publishing…" : "Go live now"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="tl-btn tl-btn-secondary"
              onClick={() => createMatch("upcoming")}
            >
              Schedule upcoming
            </button>
          </div>
        </div>

        <aside style={{ flex: "1 1 250px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong>Go-live checklist</strong>
            <span style={{ color: homeName && awayName ? "var(--lime)" : "var(--text-muted)" }}>
              Match details: {homeName && awayName ? "Filled" : "Waiting"}
            </span>
            <span style={{ color: "var(--lime)" }}>Stream route: Connected</span>
            <span style={{ color: rightsCleared ? "var(--lime)" : "var(--gold)" }}>
              Rights confirmed: {rightsCleared ? "Cleared" : "Missing confirmation"}
            </span>
          </div>
        </aside>
      </div>
    </AdminGate>
  );
}
