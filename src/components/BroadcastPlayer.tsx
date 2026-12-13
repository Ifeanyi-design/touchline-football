"use client";

import { useEffect, useRef, useState } from "react";
import {
  Cast,
  Captions,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { ClubBadge } from "./ClubBadge";

export interface TimelineMarker {
  min: string;
  pct: number;
  label: string;
  isGoal?: boolean;
}

interface BroadcastPlayerProps {
  matchId: string;
  title: string;
  homeName: string;
  homeShort: string;
  homeLogo?: string | null;
  homeColor?: string;
  awayName: string;
  awayShort: string;
  awayLogo?: string | null;
  awayColor?: string;
  homeScore: number | null;
  awayScore: number | null;
  liveMinute?: string | null;
  competitionName: string;
  heroImage: string;
  streamEmbedUrl?: string | null;
  isReplay?: boolean;
  durationLabel?: string;
  markers?: TimelineMarker[];
}

export function BroadcastPlayer({
  title,
  homeName,
  homeShort,
  homeLogo,
  homeColor = "#6FB7FF",
  awayName,
  awayShort,
  awayLogo,
  awayColor = "#FFC857",
  homeScore,
  awayScore,
  liveMinute,
  competitionName,
  heroImage,
  streamEmbedUrl,
  isReplay = false,
  durationLabel,
  markers = [],
}: BroadcastPlayerProps) {
  const {
    openModal,
    quality,
    commentaryLang,
    captionsEnabled,
    setPlayerPreference,
    spoilerFree,
    showToast,
  } = useApp();

  const playerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(isReplay ? 18 : 74);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(82);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [miniPlayer, setMiniPlayer] = useState(false);
  const [useEmbed, setUseEmbed] = useState(Boolean(streamEmbedUrl));
  const revealScore = !isReplay || !spoilerFree;

  useEffect(() => {
    if (!playing || useEmbed) return;
    const id = setInterval(() => {
      setProgress((prev) => (prev >= 99.5 ? (isReplay ? 0 : 99.5) : prev + 0.15));
    }, 1000);
    return () => clearInterval(id);
  }, [playing, useEmbed, isReplay]);

  async function toggleFullscreen() {
    const el = playerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      showToast("Fullscreen unavailable in this preview frame", "sky");
    }
  }

  const captionLine =
    commentaryLang === "Crowd only"
      ? "[Stadium crowd roar & referee whistle]"
      : `[${commentaryLang}] ${homeName} press high across midfield — searching for the decisive pass into the box.`;

  return (
    <div
      ref={playerRef}
      style={{
        position: miniPlayer ? "fixed" : "relative",
        right: miniPlayer ? 20 : undefined,
        bottom: miniPlayer ? 92 : undefined,
        width: miniPlayer ? "min(380px, calc(100vw - 32px))" : "100%",
        zIndex: miniPlayer ? 50 : undefined,
        borderRadius: 22,
        overflow: "hidden",
        border: "1px solid var(--border-strong)",
        background: "#06090A",
        boxShadow: miniPlayer
          ? "0 20px 50px rgba(0,0,0,0.75)"
          : "0 18px 44px rgba(0,0,0,0.45)",
      }}
    >
      {useEmbed && streamEmbedUrl ? (
        <div style={{ position: "relative", aspectRatio: "16 / 9", width: "100%" }}>
          <iframe
            src={streamEmbedUrl}
            title={title}
            allow="autoplay; fullscreen; encrypted-media"
            allowFullScreen
            style={{ width: "100%", height: "100%", border: 0 }}
          />
          <button
            type="button"
            onClick={() => setUseEmbed(false)}
            className="tl-btn tl-btn-secondary"
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              minHeight: 36,
              padding: "0 14px",
              fontSize: 13,
            }}
          >
            Switch to Touchline Player
          </button>
        </div>
      ) : (
        <div
          style={{
            position: "relative",
            aspectRatio: miniPlayer ? "16 / 9" : "16 / 9",
            minHeight: miniPlayer ? 200 : 340,
            maxHeight: 540,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: 18,
            backgroundImage: `linear-gradient(180deg, rgba(8,12,11,0.72) 0%, rgba(8,12,11,0.18) 38%, rgba(8,12,11,0.22) 56%, rgba(8,12,11,0.92) 100%), url(${heroImage})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {/* Top broadcast bar */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {isReplay ? (
                <span className="tl-pill tl-pill-free">
                  REPLAY · {durationLabel ?? "Highlights"}
                </span>
              ) : (
                <span className="tl-pill tl-pill-live">
                  <span className="tl-live-dot" />
                  LIVE {liveMinute ?? "ON AIR"}
                </span>
              )}

              {/* Broadcast Score Bug */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "5px 12px",
                  borderRadius: 12,
                  background: "rgba(11, 15, 14, 0.86)",
                  border: "1px solid rgba(255,255,255,0.14)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13 }}>
                  <ClubBadge name={homeName} shortCode={homeShort} logo={homeLogo} color={homeColor} size={20} />
                  {homeShort}
                </span>
                <strong
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 20,
                    fontWeight: 800,
                    color: "var(--lime)",
                    letterSpacing: "0.04em",
                  }}
                >
                  {revealScore ? `${homeScore ?? 0} – ${awayScore ?? 0}` : "• – •"}
                </strong>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13 }}>
                  {awayShort}
                  <ClubBadge name={awayName} shortCode={awayShort} logo={awayLogo} color={awayColor} size={20} />
                </span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {streamEmbedUrl && (
                <button
                  type="button"
                  onClick={() => setUseEmbed(true)}
                  className="tl-pill tl-pill-free"
                  style={{ cursor: "pointer" }}
                >
                  External Embed Feed
                </button>
              )}
              <span className="tl-pill tl-pill-free">
                {quality} · {commentaryLang}
              </span>
            </div>
          </div>

          {/* Center play toggle & live pitch telemetry overlay */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              margin: "auto 0",
            }}
          >
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause stream" : "Play stream"}
              style={{
                width: 78,
                height: 78,
                borderRadius: "50%",
                border: 0,
                background: playing ? "rgba(200, 242, 60, 0.92)" : "#C8F23C",
                color: "#0B0F0E",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: "0 0 0 10px rgba(200, 242, 60, 0.22)",
              }}
            >
              {playing ? (
                <Pause size={32} fill="#0B0F0E" aria-hidden="true" />
              ) : (
                <Play size={32} fill="#0B0F0E" aria-hidden="true" style={{ marginLeft: 3 }} />
              )}
            </button>

            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#DDE5E1",
                background: "rgba(11, 15, 14, 0.72)",
                padding: "4px 12px",
                borderRadius: 12,
              }}
            >
              {playing ? `${competitionName} · Live Broadcast` : "Paused"}
            </span>

            {captionsEnabled && (
              <div
                style={{
                  maxWidth: 540,
                  textAlign: "center",
                  padding: "6px 14px",
                  borderRadius: 10,
                  background: "rgba(6, 9, 10, 0.88)",
                  color: "#F1F5F3",
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                {captionLine}
              </div>
            )}
          </div>

          {/* Bottom scrubber & player controls */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Progress track with event markers */}
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#DDE5E1", minWidth: 44 }}>
                {isReplay ? `${Math.round(progress)}%` : liveMinute ?? "LIVE"}
              </span>
              <div
                role="slider"
                aria-label="Stream timeline"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                tabIndex={0}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                  setProgress(pct);
                }}
                style={{
                  position: "relative",
                  flex: 1,
                  height: 8,
                  borderRadius: 4,
                  background: "rgba(255,255,255,0.25)",
                  cursor: "pointer",
                }}
              >
                <div
                  style={{
                    width: `${progress}%`,
                    height: "100%",
                    borderRadius: 4,
                    background: "var(--lime)",
                  }}
                />
                {markers.map((m, i) => (
                  <span
                    key={`${m.min}-${i}`}
                    title={`${m.min} ${m.label}`}
                    style={{
                      position: "absolute",
                      left: `${Math.min(98, Math.max(2, m.pct))}%`,
                      top: -4,
                      width: 6,
                      height: 16,
                      borderRadius: 3,
                      background: m.isGoal ? "var(--lime)" : "#FFFFFF",
                      transform: "translateX(-50%)",
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setProgress(isReplay ? 0 : 99)}
                style={{
                  background: "none",
                  border: 0,
                  color: "var(--lime)",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                {isReplay ? "Restart" : "Go Live"}
              </button>
            </div>

            {/* Action buttons row */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={() => setPlaying((p) => !p)}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button
                  type="button"
                  aria-label="Back 10 seconds"
                  onClick={() => setProgress((p) => Math.max(0, p - 6))}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Forward 10 seconds"
                  onClick={() => setProgress((p) => Math.min(100, p + 6))}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  <RotateCw size={16} />
                </button>
                <button
                  type="button"
                  aria-label={muted ? "Unmute" : "Mute"}
                  onClick={() => setMuted((m) => !m)}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={100}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  style={{ width: 72, cursor: "pointer" }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  aria-label="Video quality"
                  onClick={() => openModal({ type: "quality" })}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  <SlidersHorizontal size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Captions"
                  aria-pressed={captionsEnabled}
                  onClick={() =>
                    setPlayerPreference({ captionsEnabled: !captionsEnabled })
                  }
                  className="tl-icon-btn"
                  style={{
                    width: 38,
                    height: 38,
                    borderColor: captionsEnabled ? "var(--lime)" : undefined,
                    color: captionsEnabled ? "var(--lime)" : undefined,
                  }}
                >
                  <Captions size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Audio and commentary"
                  onClick={() => openModal({ type: "audio" })}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  <Mic size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Cast to a screen"
                  onClick={() => openModal({ type: "cast" })}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  <Cast size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Mini player"
                  aria-pressed={miniPlayer}
                  onClick={() => setMiniPlayer((m) => !m)}
                  className="tl-icon-btn"
                  style={{
                    width: 38,
                    height: 38,
                    borderColor: miniPlayer ? "var(--lime)" : undefined,
                    color: miniPlayer ? "var(--lime)" : undefined,
                  }}
                >
                  <PictureInPicture2 size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Full screen"
                  onClick={toggleFullscreen}
                  className="tl-icon-btn"
                  style={{ width: 38, height: 38 }}
                >
                  {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
