"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, ExternalLink, ListVideo, Radio, Share2 } from "lucide-react";
import { countdownTo, formatCountdown, formatDateTime, formatTime } from "@/lib/format";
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
  homeSlug?: string;
  homeName: string;
  homeShort: string;
  homeLogo?: string | null;
  homeColor?: string;
  awaySlug?: string;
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
  status: "live" | "upcoming" | "finished" | string;
  kickoffAt?: string | null;
  isReplay?: boolean;
  durationLabel?: string;
  /** Present only when a real video file exists. */
  videoUrl?: string | null;
  onOpenTab?: (tab: string) => void;
}

/**
 * Match media panel.
 *
 * The previous version drew a progress bar that advanced on a timer over a still
 * image, with eight control buttons that did nothing. There is no video pipeline
 * behind this component, so it now renders one of two honest things: the partner
 * embed when a stream URL exists, or a match-centre panel with the live score, a
 * real countdown, and links to the timeline and stats.
 */
export function BroadcastPlayer({
  matchId,
  homeSlug,
  homeName,
  homeShort,
  homeLogo,
  homeColor = "#6FB7FF",
  awaySlug,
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
  status,
  kickoffAt,
  isReplay = false,
  durationLabel,
  videoUrl,
  onOpenTab,
}: BroadcastPlayerProps) {
  const { openModal, spoilerFree } = useApp();
  const [embedFailed, setEmbedFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const isUpcoming = status === "upcoming";
  const isLive = status === "live";
  const revealScore = !isReplay || !spoilerFree;

  useEffect(() => {
    if (!isUpcoming) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isUpcoming]);

  const mediaUrl = videoUrl ?? streamEmbedUrl ?? null;
  const showEmbed = Boolean(mediaUrl) && !embedFailed;

  const countdown = isUpcoming && kickoffAt ? formatCountdown(countdownTo(kickoffAt, now)) : null;

  const scoreline = revealScore ? `${homeScore ?? 0} – ${awayScore ?? 0}` : "• – •";

  const statusLabel = isLive
    ? `LIVE${liveMinute ? ` ${liveMinute}` : ""}`
    : isUpcoming
      ? kickoffAt
        ? `KICK-OFF ${formatTime(kickoffAt)}`
        : "SCHEDULED"
      : isReplay
        ? `REPLAY · ${durationLabel ?? "Highlights"}`
        : "FULL TIME";

  return (
    <div className="tl-player">
      {showEmbed ? (
        <div className="tl-player-embed">
          <iframe
            src={mediaUrl as string}
            title={`${homeName} v ${awayName}`}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onError={() => setEmbedFailed(true)}
          />
          <div className="tl-player-embed-bar">
            <span className="tl-pill tl-pill-free">
              {isLive ? <span className="tl-live-dot" /> : null}
              {statusLabel}
            </span>
            <a
              href={mediaUrl as string}
              target="_blank"
              rel="noreferrer noopener"
              className="tl-pill tl-pill-free"
            >
              Open feed <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : (
        <div
          className="tl-player-stage"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(6,9,10,0.55) 0%, rgba(6,9,10,0.3) 40%, rgba(6,9,10,0.94) 100%), url(${heroImage})`,
          }}
        >
          <div className="tl-player-top">
            <span className={isLive ? "tl-pill tl-pill-live" : "tl-pill tl-pill-free"}>
              {isLive ? <span className="tl-live-dot" /> : null}
              {statusLabel}
            </span>
            <span className="tl-pill tl-pill-free tl-hide-mobile">{competitionName}</span>
          </div>

          <div className="tl-player-center">
            <div className="tl-scorebug">
              {homeSlug ? (
                <Link href={`/teams/${homeSlug}`} className="tl-scorebug-team" aria-label={homeName}>
                  <ClubBadge name={homeName} shortCode={homeShort} logo={homeLogo} color={homeColor} size={40} />
                  <span>{homeShort}</span>
                </Link>
              ) : (
                <span className="tl-scorebug-team">
                  <ClubBadge name={homeName} shortCode={homeShort} logo={homeLogo} color={homeColor} size={40} />
                  <span>{homeShort}</span>
                </span>
              )}

              <strong className="tl-scorebug-score">{scoreline}</strong>

              {awaySlug ? (
                <Link href={`/teams/${awaySlug}`} className="tl-scorebug-team" aria-label={awayName}>
                  <ClubBadge name={awayName} shortCode={awayShort} logo={awayLogo} color={awayColor} size={40} />
                  <span>{awayShort}</span>
                </Link>
              ) : (
                <span className="tl-scorebug-team">
                  <ClubBadge name={awayName} shortCode={awayShort} logo={awayLogo} color={awayColor} size={40} />
                  <span>{awayShort}</span>
                </span>
              )}
            </div>

            {countdown && (
              <div className="tl-countdown">
                <CalendarClock size={16} aria-hidden="true" />
                <span>Kick-off in</span>
                <strong>{countdown}</strong>
              </div>
            )}

            {isUpcoming && kickoffAt && (
              <span className="tl-player-note">{formatDateTime(kickoffAt)}</span>
            )}

            {!isUpcoming && (
              <span className="tl-player-note">
                {embedFailed
                  ? "The partner feed could not be loaded. The match centre below stays live."
                  : "No video feed for this fixture. Follow the score, timeline and stats below."}
              </span>
            )}
          </div>

          <div className="tl-player-actions">
            {onOpenTab && (
              <button type="button" className="tl-btn tl-btn-primary" onClick={() => onOpenTab("Timeline")}>
                <ListVideo size={16} aria-hidden="true" />
                Match timeline
              </button>
            )}
            {onOpenTab && (
              <button type="button" className="tl-btn tl-btn-secondary" onClick={() => onOpenTab("Stats")}>
                <Radio size={16} aria-hidden="true" />
                Stats
              </button>
            )}
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              onClick={() =>
                openModal({ type: "share", title: `${homeName} v ${awayName}`, path: `/watch/${matchId}` })
              }
            >
              <Share2 size={16} aria-hidden="true" />
              Share
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
