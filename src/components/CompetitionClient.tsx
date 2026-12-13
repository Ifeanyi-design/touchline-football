"use client";

import { useState } from "react";
import Link from "next/link";
import type {
  SportScoreBracketResponse,
  SportScoreStandingRow,
  SportScoreTopScorer,
} from "@/lib/football-api/sportscore";
import { StandingsTable } from "./StandingsTable";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";
import type { FixtureItem } from "./FixturesClient";
import type { VideoCardData } from "./CatchUpRail";

interface CompetitionClientProps {
  competition: {
    slug: string;
    name: string;
    shortCode: string;
    country: string;
    logo: string;
    accentColor: string;
    metaText: string;
  };
  tables: Array<{ group: string; rows: SportScoreStandingRow[] }>;
  topScorers: SportScoreTopScorer[];
  bracket: SportScoreBracketResponse | null;
  matches: FixtureItem[];
  videos: VideoCardData[];
}

export function CompetitionClient({
  competition,
  tables,
  topScorers,
  bracket,
  matches,
  videos,
}: CompetitionClientProps) {
  const availableTabs = [
    "Table",
    "Fixtures",
    "Top Scorers",
    ...(bracket?.rounds?.length ? ["Bracket"] : []),
    "Videos",
  ];
  const [tab, setTab] = useState(availableTabs[0]);
  const { isFollowing, toggleFollow } = useApp();
  const following = isFollowing("competition", competition.slug);

  return (
    <main className="tl-main">
      <div
        className="tl-card"
        style={{
          padding: "28px 24px",
          background: "linear-gradient(135deg, #16261F, #111716)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 20,
        }}
      >
        <ClubBadge
          name={competition.name}
          shortCode={competition.shortCode}
          logo={competition.logo}
          color={competition.accentColor}
          size={76}
          ring
        />
        <div style={{ flex: "1 1 260px" }}>
          <h1 className="tl-h1">{competition.name.toUpperCase()}</h1>
          <span style={{ color: "var(--text-muted)" }}>
            {competition.country} · {competition.metaText || "2026/2027 Season"}
          </span>
        </div>
        <button
          type="button"
          className={following ? "tl-btn tl-btn-secondary" : "tl-btn tl-btn-primary"}
          onClick={() =>
            toggleFollow({
              entityType: "competition",
              entitySlug: competition.slug,
              entityName: competition.name,
              entityMeta: competition.metaText || competition.country,
            })
          }
        >
          {following ? "Following" : "Follow competition"}
        </button>
      </div>

      <div className="tl-tablist" role="tablist" aria-label="Competition sections">
        {availableTabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="tl-tab"
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Table" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {tables.length === 0 ? (
            <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
              League table is not available for this competition yet.
            </div>
          ) : (
            tables.map((tbl, idx) => (
              <StandingsTable
                key={tbl.group || idx}
                title={tbl.group ? `${competition.name} · ${tbl.group}` : "STANDINGS"}
                rows={tbl.rows ?? []}
              />
            ))
          )}
        </div>
      )}

      {tab === "Fixtures" && (
        <div className="tl-card" style={{ overflow: "hidden" }}>
          {matches.length === 0 ? (
            <div className="tl-card-pad" style={{ color: "var(--text-muted)" }}>
              No recent or scheduled fixtures cached for this competition yet.
            </div>
          ) : (
            matches.map((m) => (
              <Link
                key={m.id}
                href={m.status === "upcoming" ? `/match/${m.id}` : `/watch/${m.id}`}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 12,
                  alignItems: "center",
                  padding: "14px 20px",
                  borderBottom: "1px solid var(--border)",
                  color: "var(--text)",
                }}
              >
                <span className={m.status === "live" ? "tl-pill tl-pill-live" : "tl-pill tl-pill-free"}>
                  {m.status === "live"
                    ? `LIVE ${m.liveMinute ?? ""}`
                    : m.status === "upcoming"
                    ? new Date(m.kickoffIso).toLocaleDateString()
                    : "FT"}
                </span>
                <span style={{ flex: 1, fontWeight: 600 }}>
                  {m.homeName} v {m.awayName}
                </span>
                <strong style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>
                  {m.status === "upcoming" ? "Preview" : `${m.homeScore ?? 0} – ${m.awayScore ?? 0}`}
                </strong>
              </Link>
            ))
          )}
        </div>
      )}

      {tab === "Top Scorers" && (
        <div className="tl-card tl-card-pad">
          {topScorers.length === 0 ? (
            <span style={{ color: "var(--text-muted)" }}>Top scorer leaderboard unavailable.</span>
          ) : (
            <div className="tl-table-wrap" tabIndex={0} role="region" aria-label="Top scorers">
              <table className="tl-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Player</th>
                    <th>Club</th>
                    <th>Matches</th>
                    <th>Goals</th>
                    <th>Assists</th>
                  </tr>
                </thead>
                <tbody>
                  {topScorers.map((s) => (
                    <tr key={`${s.rank}-${s.player_slug}`}>
                      <td>{s.rank}</td>
                      <td>
                        <Link
                          href={`/players/${s.player_slug}`}
                          style={{ color: "var(--text)", fontWeight: 700 }}
                        >
                          {s.player}
                        </Link>
                      </td>
                      <td>
                        <Link
                          href={`/teams/${s.team_slug}`}
                          style={{ color: "var(--text-muted)" }}
                        >
                          {s.team}
                        </Link>
                      </td>
                      <td>{s.matches}</td>
                      <td style={{ fontWeight: 800, color: "var(--lime)" }}>{s.goals}</td>
                      <td>{s.assists}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "Bracket" && bracket?.rounds && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {bracket.rounds.slice(-4).map((round) => (
            <div key={round.name} className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 className="tl-h2" style={{ fontSize: 24 }}>{round.name}</h2>
              <div className="tl-card-grid">
                {round.matchups.slice(0, 8).map((mu, idx) => (
                  <div
                    key={idx}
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
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: mu.winner === "home" ? 800 : 600 }}>
                      <span>{mu.home}</span>
                      <span>{mu.home_score ?? "-"}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: mu.winner === "away" ? 800 : 600 }}>
                      <span>{mu.away}</span>
                      <span>{mu.away_score ?? "-"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "Videos" && (
        <div className="tl-card-grid">
          {videos.map((v) => (
            <Link
              key={v.slug}
              href={`/replay/${v.slug}`}
              className="tl-card tl-card-hover"
              style={{ overflow: "hidden", color: "var(--text)" }}
            >
              <div
                style={{
                  height: 155,
                  backgroundImage: `url(${v.thumbnail})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div style={{ padding: 14 }}>
                <strong style={{ display: "block" }}>{v.title}</strong>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  {v.category} · {v.duration}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
