"use client";

import { useState } from "react";
import Link from "next/link";
import { Volume2, VolumeX } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";
import type { MatchRow } from "./LivePageClient";

export function MultiviewClient({ matches }: { matches: MatchRow[] }) {
  const { user, openModal } = useApp();
  const maxTiles = user?.plan === "premium" ? 4 : 2;
  const [selectedIds, setSelectedIds] = useState<string[]>(
    matches.slice(0, maxTiles).map((m) => m.id)
  );
  const [activeAudioIdx, setActiveAudioIdx] = useState(0);
  const [layout, setLayout] = useState(maxTiles === 4 ? "2 by 2" : "Side by side");
  const [swappingSlot, setSwappingSlot] = useState<number | null>(null);

  const visibleMatches = selectedIds
    .slice(0, maxTiles)
    .map((id) => matches.find((m) => m.id === id))
    .filter(Boolean) as MatchRow[];

  return (
    <main className="tl-main" style={{ gap: 18 }}>
      <div className="tl-section-head">
        <div>
          <h1 className="tl-h1">MULTIVIEW</h1>
          <span style={{ color: "var(--text-muted)" }}>
            Tap a game to switch sound. {user?.plan === "premium" ? "Up to 4 games (Premium)" : "Up to 2 games on Free (4 on Premium)"}.
          </span>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="tl-btn tl-btn-secondary"
            onClick={() =>
              openModal({
                type: "multiviewLayout",
                current: layout,
                onSelect: (nextLayout) => {
                  setLayout(nextLayout);
                  if (nextLayout === "2 by 2" && user?.plan !== "premium") {
                    openModal({ type: "premiumGate" });
                  }
                },
              })
            }
          >
            Layout: {layout}
          </button>
          <Link href="/live" className="tl-btn tl-btn-ghost">
            All live games
          </Link>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            layout === "One big, one small"
              ? "minmax(0, 2fr) minmax(240px, 1fr)"
              : "repeat(auto-fit, minmax(380px, 1fr))",
          gap: 14,
        }}
      >
        {visibleMatches.map((m, idx) => {
          const soundOn = activeAudioIdx === idx;
          return (
            <div
              key={m.id}
              style={{
                position: "relative",
                minHeight: 280,
                borderRadius: 18,
                padding: 16,
                border: `3px solid ${soundOn ? "var(--lime)" : "var(--border)"}`,
                backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.35), rgba(11,15,14,0.9)), url(${m.heroImage})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    background: "#0B0F0E",
                    padding: "6px 12px",
                    borderRadius: 10,
                    fontFamily: "var(--font-display)",
                    fontWeight: 700,
                    fontSize: 20,
                  }}
                >
                  {m.homeShort} {m.homeScore ?? 0}–{m.awayScore ?? 0} {m.awayShort} · {m.liveMinute ?? "LIVE"}
                </span>
                <button
                  type="button"
                  className="tl-btn tl-btn-secondary"
                  style={{ minHeight: 34, padding: "0 12px", fontSize: 12 }}
                  onClick={() => setSwappingSlot(swappingSlot === idx ? null : idx)}
                >
                  Swap
                </button>
              </div>

              {swappingSlot === idx && (
                <div
                  style={{
                    background: "rgba(11,15,14,0.92)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    padding: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <strong style={{ fontSize: 13 }}>Pick match for slot {idx + 1}:</strong>
                  {matches.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      className="tl-btn tl-btn-ghost"
                      style={{ minHeight: 34, justifyContent: "flex-start", fontSize: 13 }}
                      onClick={() => {
                        const next = [...selectedIds];
                        next[idx] = cand.id;
                        setSelectedIds(next);
                        setSwappingSlot(null);
                      }}
                    >
                      {cand.homeName} v {cand.awayName}
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  aria-pressed={soundOn}
                  onClick={() => setActiveAudioIdx(idx)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    background: soundOn ? "var(--lime)" : "#0B0F0E",
                    color: soundOn ? "#0B0F0E" : "var(--text)",
                    border: "1px solid var(--border)",
                    padding: "8px 14px",
                    borderRadius: 10,
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  {soundOn ? "Sound on" : "Muted — tap for audio"}
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <ClubBadge name={m.homeName} shortCode={m.homeShort} logo={m.homeLogo} color={m.homeColor} size={26} />
                  <ClubBadge name={m.awayName} shortCode={m.awayShort} logo={m.awayLogo} color={m.awayColor} size={26} />
                  <Link href={`/watch/${m.id}`} style={{ fontSize: 13, fontWeight: 700 }}>
                    Full player
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {user?.plan !== "premium" && (
        <div
          className="tl-card tl-card-pad"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 14,
          }}
        >
          <span>Want 4 simultaneous games in 2×2 Full HD? Upgrade to Touchline Premium.</span>
          <Link href="/plans" className="tl-btn tl-btn-primary">
            Unlock 4-game Multiview
          </Link>
        </div>
      )}
    </main>
  );
}
