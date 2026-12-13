"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, Eye, EyeOff, Play, Scissors, Share2 } from "lucide-react";
import { BroadcastPlayer } from "./BroadcastPlayer";
import { useApp } from "./AppProvider";
import type { VideoCardData } from "./CatchUpRail";

interface ReplayClientProps {
  video: VideoCardData & {
    matchId: string | null;
    homeName: string | null;
    awayName: string | null;
    momentsJson: Array<{ min: string; pct: number; text: string }>;
  };
  upNext: VideoCardData[];
}

export function ReplayClient({ video, upNext }: ReplayClientProps) {
  const { spoilerFree, user, openModal, showToast, refreshCounts } = useApp();
  const [lengthMode, setLengthMode] = useState("Highlights · 8 min");
  const [showScore, setShowScore] = useState(!spoilerFree);

  async function saveToLibrary() {
    if (!user) {
      openModal({
        type: "authGate",
        reason: "Create a free account to save replays and highlights to Your Library.",
      });
      return;
    }
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "saved",
        targetType: "video",
        targetId: video.slug,
        title: video.title,
        meta: video.metaText,
        href: `/replay/${video.slug}`,
        progressPct: 10,
      }),
    });
    if (res.ok) {
      await refreshCounts();
      showToast("Saved to Your Library");
    }
  }

  return (
    <main className="tl-main tl-watch-layout">
      <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
        <BroadcastPlayer
          matchId={video.matchId ?? video.slug}
          title={video.title}
          homeName={video.homeName ?? video.title}
          homeShort={(video.homeName ?? "HOM").slice(0, 3).toUpperCase()}
          awayName={video.awayName ?? "Touchline"}
          awayShort={(video.awayName ?? "AWY").slice(0, 3).toUpperCase()}
          homeScore={video.scoreLine ? Number(video.scoreLine.split("–")[0]?.trim()) || 2 : 2}
          awayScore={video.scoreLine ? Number(video.scoreLine.split("–")[1]?.trim()) || 1 : 1}
          competitionName={video.metaText}
          heroImage={video.thumbnail}
          isReplay
          durationLabel={lengthMode.split(" · ")[1]}
          markers={video.momentsJson.map((m) => ({
            min: m.min,
            pct: m.pct,
            label: m.text,
            isGoal: true,
          }))}
        />

        {/* Length Switcher */}
        <div className="tl-pill-tabs" role="group" aria-label="Replay duration">
          {["Highlights · 8 min", "Condensed · 25 min", "Full match · 1 h 54"].map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lengthMode === l}
              className="tl-pill-tab"
              onClick={() => setLengthMode(l)}
            >
              {l}
            </button>
          ))}
        </div>

        {/* Title & Spoiler Toggle */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div>
            <h1 className="tl-h1" style={{ fontSize: "clamp(1.75rem, 3vw, 2.3rem)" }}>
              {video.title.toUpperCase()}
            </h1>
            <span style={{ color: "var(--text-muted)", fontSize: 15 }}>
              {video.metaText} · {lengthMode}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {video.scoreLine && (
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 800,
                  fontSize: 28,
                  padding: "4px 14px",
                  borderRadius: 12,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                }}
              >
                {showScore ? video.scoreLine : "Score hidden"}
              </span>
            )}
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              style={{ minHeight: 42, padding: "0 16px" }}
              onClick={() => setShowScore((s) => !s)}
            >
              {showScore ? <EyeOff size={16} /> : <Eye size={16} />}
              {showScore ? "Hide score" : "Show score"}
            </button>
          </div>
        </div>

        {/* Key Moments */}
        {video.momentsJson.length > 0 && (
          <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 className="tl-h2" style={{ fontSize: 22 }}>KEY MOMENTS</h2>
            {video.momentsJson.map((m, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "var(--surface-2)",
                }}
              >
                <strong style={{ fontFamily: "var(--font-display)", color: "var(--lime)", fontSize: 20, minWidth: 48 }}>
                  {m.min}
                </strong>
                <span>{m.text}</span>
              </div>
            ))}
          </section>
        )}

        {/* Action Strip */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="tl-btn tl-btn-primary" onClick={saveToLibrary}>
            <Bookmark size={16} />
            Save for later
          </button>
          <button
            type="button"
            className="tl-btn tl-btn-secondary"
            onClick={() =>
              openModal({ type: "clip", matchId: video.slug, title: video.title })
            }
          >
            <Scissors size={16} />
            Make a clip
          </button>
          <button
            type="button"
            className="tl-btn tl-btn-secondary"
            onClick={() =>
              openModal({
                type: "share",
                title: video.title,
                path: `/replay/${video.slug}`,
              })
            }
          >
            <Share2 size={16} />
            Share
          </button>
        </div>
      </div>

      {/* Up Next Sidebar */}
      <aside style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="tl-h2" style={{ fontSize: 26 }}>UP NEXT</h2>
        {upNext.map((n) => (
          <Link
            key={n.slug}
            href={`/replay/${n.slug}`}
            className="tl-card tl-card-hover"
            style={{
              display: "flex",
              gap: 14,
              alignItems: "center",
              padding: 10,
              color: "var(--text)",
            }}
          >
            <span
              style={{
                position: "relative",
                flex: "0 0 118px",
                height: 70,
                borderRadius: 12,
                backgroundImage: `linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.45)), url(${n.thumbnail})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Play size={20} fill="#C8F23C" color="#C8F23C" />
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <strong style={{ fontSize: 15, lineHeight: 1.25 }}>{n.title}</strong>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                {n.category} · {n.duration}
              </span>
            </span>
          </Link>
        ))}
      </aside>
    </main>
  );
}
