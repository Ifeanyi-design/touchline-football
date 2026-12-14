"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";

export interface MatchRow {
  id: string;
  homeSlug: string;
  homeName: string;
  homeShort: string;
  homeLogo: string;
  homeColor: string;
  awaySlug: string;
  awayName: string;
  awayShort: string;
  awayLogo: string;
  awayColor: string;
  homeScore: number | null;
  awayScore: number | null;
  status: string;
  statusText: string;
  liveMinute: string | null;
  competitionSlug: string;
  competitionName: string;
  accessTier: string;
  hasStream: boolean;
  heroImage: string;
}

const FILTERS = [
  "All",
  "Premier League",
  "Europe",
  "Top Leagues",
  "Women & Cups",
];

export function LivePageClient({
  liveMatches,
  scoresOnly,
}: {
  liveMatches: MatchRow[];
  scoresOnly: MatchRow[];
}) {
  const [filter, setFilter] = useState("All");
  const { user, openModal } = useApp();
  const withVideo = liveMatches.filter((m) => m.hasStream).length;

  const filtered = liveMatches.filter((m) => {
    if (filter === "All") return true;
    const comp = m.competitionName.toLowerCase();
    if (filter === "Premier League") return comp.includes("premier league");
    if (filter === "Europe") return comp.includes("champions") || comp.includes("europa");
    if (filter === "Top Leagues") {
      return (
        comp.includes("liga") ||
        comp.includes("serie a") ||
        comp.includes("bundesliga") ||
        comp.includes("ligue 1") ||
        comp.includes("j1")
      );
    }
    return comp.includes("women") || comp.includes("cup");
  });

  return (
    <main className="tl-main">
      <div className="tl-section-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <h1 className="tl-h1">LIVE NOW</h1>
          <span style={{ color: "var(--text-muted)" }}>
            {liveMatches.length} {liveMatches.length === 1 ? "match" : "matches"} in play ·{" "}
            {withVideo > 0 ? `${withVideo} with video · ` : ""}Real-time scores &amp; match centres
          </span>
        </div>
        <Link href="/multiview" className="tl-btn tl-btn-secondary">
          <LayoutGrid size={17} aria-hidden="true" />
          Open Multiview
        </Link>
      </div>

      <div className="tl-pill-tabs" role="tablist" aria-label="Filter live competitions">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className="tl-pill-tab"
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <strong>No live matches in this category right now</strong>
          <span style={{ color: "var(--text-muted)" }}>
            Switch back to All or check upcoming kick-offs in Fixtures.
          </span>
          <div>
            <button type="button" className="tl-btn tl-btn-primary" onClick={() => setFilter("All")}>
              Show all live matches
            </button>
          </div>
        </div>
      ) : (
        <div className="tl-card-grid">
          {filtered.map((m) => {
            const locked = m.accessTier === "premium" && user?.plan !== "premium";
            return (
              <div
                key={m.id}
                className="tl-card tl-card-hover"
                style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}
              >
                <div
                  style={{
                    position: "relative",
                    height: 170,
                    padding: 14,
                    backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.22), rgba(11,15,14,0.92)), url(${m.heroImage})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span className="tl-pill tl-pill-live">
                      <span className="tl-live-dot" />
                      {m.liveMinute ?? "LIVE"}
                    </span>
                    <span className={m.accessTier === "premium" ? "tl-pill tl-pill-premium" : "tl-pill tl-pill-free"}>
                      {m.accessTier === "premium" ? "Premium" : "Free"}
                    </span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <ClubBadge name={m.homeName} shortCode={m.homeShort} logo={m.homeLogo} color={m.homeColor} size={34} />
                      <strong style={{ fontFamily: "var(--font-display)", fontSize: 30 }}>
                        {m.homeScore ?? 0} – {m.awayScore ?? 0}
                      </strong>
                      <ClubBadge name={m.awayName} shortCode={m.awayShort} logo={m.awayLogo} color={m.awayColor} size={34} />
                    </div>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                      {m.hasStream ? "Video" : "Scores"}
                    </span>
                  </div>
                </div>

                <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
                  <div>
                    <strong style={{ fontSize: 17, display: "block" }}>
                      {m.homeName} v {m.awayName}
                    </strong>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      {m.competitionName}
                    </span>
                  </div>
                  <div style={{ marginTop: "auto", display: "flex", gap: 8 }}>
                    {locked ? (
                      <button
                        type="button"
                        className="tl-btn tl-btn-primary"
                        style={{ width: "100%", background: "var(--gold)" }}
                        onClick={() => openModal({ type: "premiumGate" })}
                      >
                        Unlock with Premium
                      </button>
                    ) : (
                      <Link href={`/watch/${m.id}`} className="tl-btn tl-btn-primary" style={{ width: "100%" }}>
                        {m.hasStream ? "Watch" : "Match centre"}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SCORES ONLY board */}
      <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="tl-section-title">
          <span className="tl-bar tl-bar-sky" />
          <h2 className="tl-h2">SCORES ONLY</h2>
        </div>
        <div className="tl-card" style={{ overflow: "hidden" }}>
          {scoresOnly.map((m) => (
            <Link
              key={m.id}
              href={`/watch/${m.id}`}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 12,
                padding: "14px 20px",
                borderBottom: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              <span style={{ minWidth: 68, fontSize: 13, fontWeight: 700, color: "var(--text-muted)" }}>
                {m.status === "finished" ? "FT" : m.statusText}
              </span>
              <span style={{ flex: "1 1 160px", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, fontWeight: 600 }}>
                {m.homeName}
                <ClubBadge name={m.homeName} shortCode={m.homeShort} logo={m.homeLogo} color={m.homeColor} size={24} />
              </span>
              <strong style={{ width: 64, textAlign: "center", fontFamily: "var(--font-display)", fontSize: 24 }}>
                {m.homeScore ?? "-"} – {m.awayScore ?? "-"}
              </strong>
              <span style={{ flex: "1 1 160px", display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                <ClubBadge name={m.awayName} shortCode={m.awayShort} logo={m.awayLogo} color={m.awayColor} size={24} />
                {m.awayName}
              </span>
              <span style={{ fontSize: 13, color: "var(--text-subtle)" }}>{m.competitionName}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
