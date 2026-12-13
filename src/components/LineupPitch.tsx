"use client";

import { useState } from "react";
import Link from "next/link";
import type { SportScoreLineupPlayer } from "@/lib/football-api/sportscore";

interface LineupPitchProps {
  homeName: string;
  awayName: string;
  homeFormation?: string;
  awayFormation?: string;
  homeColor?: string;
  awayColor?: string;
  homeXi?: SportScoreLineupPlayer[];
  awayXi?: SportScoreLineupPlayer[];
  homeSubs?: SportScoreLineupPlayer[];
  awaySubs?: SportScoreLineupPlayer[];
}

function groupByLines(players: SportScoreLineupPlayer[]) {
  const gk = players.filter((p) => (p.position ?? "").toUpperCase().startsWith("G"));
  const def = players.filter((p) => (p.position ?? "").toUpperCase().startsWith("D"));
  const mid = players.filter((p) => (p.position ?? "").toUpperCase().startsWith("M"));
  const fwd = players.filter((p) => (p.position ?? "").toUpperCase().startsWith("F"));

  const rows = [gk, def, mid, fwd].filter((r) => r.length > 0);
  if (rows.length >= 2) return rows;

  // Fallback split if positions are omitted
  return [
    players.slice(0, 1),
    players.slice(1, 5),
    players.slice(5, 8),
    players.slice(8, 11),
  ].filter((r) => r.length > 0);
}

export function LineupPitch({
  homeName,
  awayName,
  homeFormation = "4-3-3",
  awayFormation = "4-2-3-1",
  homeColor = "#6FB7FF",
  awayColor = "#FFC857",
  homeXi = [],
  awayXi = [],
  homeSubs = [],
  awaySubs = [],
}: LineupPitchProps) {
  const [side, setSide] = useState<"home" | "away">("home");
  const activeXi = side === "home" ? homeXi : awayXi;
  const activeSubs = side === "home" ? homeSubs : awaySubs;
  const activeColor = side === "home" ? homeColor : awayColor;
  const activeFormation = side === "home" ? homeFormation : awayFormation;

  if (homeXi.length === 0 && awayXi.length === 0) {
    return (
      <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
        Confirmed line-ups appear about one hour before kick-off when published by the match feed.
      </div>
    );
  }

  const rows = groupByLines(activeXi);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div className="tl-pill-tabs" role="group" aria-label="Choose team lineup">
          <button
            type="button"
            className="tl-pill-tab"
            aria-pressed={side === "home"}
            onClick={() => setSide("home")}
          >
            {homeName} ({homeFormation})
          </button>
          <button
            type="button"
            className="tl-pill-tab"
            aria-pressed={side === "away"}
            onClick={() => setSide("away")}
          >
            {awayName} ({awayFormation})
          </button>
        </div>
        <span style={{ color: "var(--text-muted)", fontSize: 14, fontWeight: 600 }}>
          Formation: {activeFormation}
        </span>
      </div>

      {/* Pitch Diagram matching Watch.dc.html */}
      <div
        style={{
          position: "relative",
          borderRadius: 22,
          overflow: "hidden",
          background: "repeating-linear-gradient(0deg, #123824 0 52px, #16422A 52px 104px)",
          border: "1px solid var(--border)",
          padding: "28px 18px",
          display: "flex",
          flexDirection: "column",
          gap: 26,
        }}
      >
        <svg
          viewBox="0 0 400 220"
          width="100%"
          height="100%"
          fill="none"
          stroke="#7FA08C"
          strokeWidth="1"
          strokeOpacity="0.45"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <path d="M0 110h400" />
          <circle cx="200" cy="110" r="30" />
          <path d="M130 0v28h140V0M130 220v-28h140v28" />
        </svg>

        {rows.map((line, idx) => (
          <div
            key={idx}
            style={{
              position: "relative",
              display: "flex",
              justifyContent: "space-around",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            {line.map((player) => {
              const slug =
                player.slug ??
                player.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
              return (
                <Link
                  key={`${player.name}-${player.number ?? ""}`}
                  href={`/players/${slug}`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                    color: "var(--text)",
                    fontSize: 13,
                    fontWeight: 600,
                    minWidth: 74,
                    textAlign: "center",
                  }}
                >
                  <span
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: activeColor,
                      color: "#0B0F0E",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 15,
                      border: "2px solid #0B0F0E",
                    }}
                  >
                    {player.number ?? "•"}
                  </span>
                  <span style={{ textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}>
                    {player.name.split(" ").slice(-1)[0]}
                    {player.captain ? " (C)" : ""}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      {activeSubs.length > 0 && (
        <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: 20 }}>
            SUBSTITUTES
          </strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {activeSubs.map((sub) => {
              const slug =
                sub.slug ?? sub.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
              return (
                <Link
                  key={sub.name}
                  href={`/players/${slug}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: 12,
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    color: "var(--text)",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  <span style={{ color: "var(--lime)", fontWeight: 800 }}>
                    {sub.number ?? "-"}
                  </span>
                  {sub.name}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
