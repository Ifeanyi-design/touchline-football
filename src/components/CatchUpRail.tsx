"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { useApp } from "./AppProvider";

export interface VideoCardData {
  slug: string;
  title: string;
  category: string;
  duration: string;
  thumbnail: string;
  metaText: string;
  scoreLine?: string | null;
}

export function CatchUpRail({ items }: { items: VideoCardData[] }) {
  const { spoilerFree } = useApp();

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="tl-section-head">
        <div className="tl-section-title">
          <span className="tl-bar" />
          <h2 className="tl-h2">CATCH UP</h2>
        </div>
        <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
          {spoilerFree
            ? "Spoiler-free is on: scores are hidden"
            : "Spoiler-free is off: scores shown"}
        </span>
      </div>

      <div className="tl-card-grid">
        {items.map((clip) => (
          <Link
            key={clip.slug}
            href={`/replay/${clip.slug}`}
            style={{
              color: "var(--text)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div
              className="tl-card-hover"
              style={{
                position: "relative",
                height: 170,
                borderRadius: 20,
                overflow: "hidden",
                border: "1px solid var(--border)",
                backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.12), rgba(11,15,14,0.72)), url(${clip.thumbnail})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  background: "rgba(11,15,14,0.78)",
                  border: "2px solid var(--lime)",
                }}
              >
                <Play size={22} fill="#C8F23C" color="#C8F23C" aria-hidden="true" style={{ marginLeft: 2 }} />
              </span>
              <span
                style={{
                  position: "absolute",
                  right: 10,
                  bottom: 10,
                  background: "rgba(11,15,14,0.88)",
                  fontSize: 12,
                  fontWeight: 700,
                  padding: "3px 8px",
                  borderRadius: 8,
                }}
              >
                {clip.duration}
              </span>
              {!spoilerFree && clip.scoreLine && (
                <span
                  style={{
                    position: "absolute",
                    left: 10,
                    bottom: 10,
                    background: "rgba(11,15,14,0.88)",
                    color: "var(--lime)",
                    fontSize: 12,
                    fontWeight: 800,
                    padding: "3px 8px",
                    borderRadius: 8,
                  }}
                >
                  {clip.scoreLine}
                </span>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <strong style={{ fontSize: 16 }}>{clip.title}</strong>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                {clip.metaText}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
