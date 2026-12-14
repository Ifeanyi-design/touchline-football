"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CalendarPlus } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";
import { countdownTo, formatCountdown, formatDateTime } from "@/lib/format";

interface MatchPreviewClientProps {
  match: {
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
    kickoffIso: string;
    competitionSlug: string;
    competitionName: string;
    venue: string | null;
    round: string | null;
    heroImage: string;
    hasStream: boolean;
  };
  homeForm: string[];
  awayForm: string[];
  headToHead: { homeWins: number; draws: number; awayWins: number; meetings: number };
  initialPoll: {
    home: number;
    draw: number;
    away: number;
    total: number;
    homePct: number;
    drawPct: number;
    awayPct: number;
  };
}

export function MatchPreviewClient({
  match,
  homeForm,
  awayForm,
  headToHead,
  initialPoll,
}: MatchPreviewClientProps) {
  const { openModal, showToast } = useApp();
  const [now, setNow] = useState(() => Date.now());
  const [poll, setPoll] = useState(initialPoll);
  const [votedChoice, setVotedChoice] = useState<"home" | "draw" | "away" | null>(null);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const countdown = formatCountdown(countdownTo(match.kickoffIso, now));

  async function submitVote(choice: "home" | "draw" | "away") {
    if (voting) return;
    setVoting(true);
    setVotedChoice(choice);
    try {
      const res = await fetch(`/api/matches/${match.id}/poll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      if (res.ok) {
        const json = await res.json();
        setPoll(json.poll);
        showToast("Vote recorded");
      } else {
        const json = await res.json().catch(() => ({}));
        showToast(json.error ?? "Could not record the vote", "coral");
        setVotedChoice(null);
      }
    } finally {
      setVoting(false);
    }
  }

  function downloadIcs() {
    const start = new Date(match.kickoffIso);
    const end = new Date(start.getTime() + 105 * 60_000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${match.homeName} v ${match.awayName}`,
      `DESCRIPTION:${match.competitionName} on Touchline`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${match.homeShort}-v-${match.awayShort}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Calendar file downloaded");
  }

  const pollRows: Array<{ key: "home" | "draw" | "away"; label: string; pct: number; votes: number }> = [
    { key: "home", label: match.homeName, pct: poll.homePct, votes: poll.home },
    { key: "draw", label: "Draw", pct: poll.drawPct, votes: poll.draw },
    { key: "away", label: match.awayName, pct: poll.awayPct, votes: poll.away },
  ];

  const formRow = (name: string, form: string[]) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <strong style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</strong>
      {form.length === 0 ? (
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Not available</span>
      ) : (
        <span style={{ display: "flex", gap: 6 }}>
          {form.map((ch, idx) => (
            <span
              key={idx}
              aria-label={ch === "W" ? "Win" : ch === "D" ? "Draw" : "Loss"}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 28,
                height: 28,
                borderRadius: 8,
                background: ch === "W" ? "var(--lime)" : ch === "D" ? "#B9C5BF" : "#FF8B73",
                color: "#0B0F0E",
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              {ch}
            </span>
          ))}
        </span>
      )}
    </div>
  );

  const h2hTotal = headToHead.homeWins + headToHead.draws + headToHead.awayWins;

  return (
    <main className="tl-main tl-main-narrow">
      <section
        className="tl-card"
        style={{
          padding: "32px 24px",
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          alignItems: "center",
          backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.45), rgba(11,15,14,0.95)), url(${match.heroImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <span className="tl-pill tl-pill-free">
          {match.competitionName}
          {match.round ? ` · ${match.round}` : ""}
        </span>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: "clamp(16px, 5vw, 46px)",
          }}
        >
          <Link
            href={`/teams/${match.homeSlug}`}
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, color: "var(--text)", maxWidth: 160 }}
          >
            <ClubBadge name={match.homeName} shortCode={match.homeShort} logo={match.homeLogo} color={match.homeColor} size={88} ring />
            <strong style={{ fontSize: 17, lineHeight: 1.2 }}>{match.homeName}</strong>
          </Link>

          <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "center" }}>
            <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Kick-off in</span>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: "clamp(2rem, 5vw, 3.4rem)",
                color: "var(--lime)",
                lineHeight: 1,
                letterSpacing: "0.03em",
                whiteSpace: "nowrap",
              }}
            >
              {countdown}
            </div>
            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{formatDateTime(match.kickoffIso)}</span>
          </div>

          <Link
            href={`/teams/${match.awaySlug}`}
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, color: "var(--text)", maxWidth: 160 }}
          >
            <ClubBadge name={match.awayName} shortCode={match.awayShort} logo={match.awayLogo} color={match.awayColor} size={88} ring />
            <strong style={{ fontSize: 17, lineHeight: 1.2 }}>{match.awayName}</strong>
          </Link>
        </div>

        <h1 className="tl-h1" style={{ fontSize: "clamp(1.6rem, 3vw, 2.3rem)" }}>
          {match.homeName} v {match.awayName}
        </h1>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          <button
            type="button"
            className="tl-btn tl-btn-primary"
            onClick={() =>
              openModal({
                type: "remind",
                matchId: match.id,
                title: `${match.homeName} v ${match.awayName}`,
                kickoffIso: match.kickoffIso,
                competition: match.competitionName,
              })
            }
          >
            <Bell size={18} aria-hidden="true" />
            Remind me
          </button>
          <button type="button" className="tl-btn tl-btn-secondary" onClick={downloadIcs}>
            <CalendarPlus size={18} aria-hidden="true" />
            Add to calendar
          </button>
          <Link href={`/watch/${match.id}`} className="tl-btn tl-btn-ghost">
            Match centre
          </Link>
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(290px, 100%), 1fr))", gap: 18 }}>
        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>
            RECENT FORM
          </h2>
          {formRow(match.homeName, homeForm)}
          {formRow(match.awayName, awayForm)}
          {homeForm.length === 0 && awayForm.length === 0 && (
            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
              The provider has not published a form guide for this competition.
            </span>
          )}
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>
            HEAD TO HEAD
          </h2>
          {h2hTotal === 0 ? (
            <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
              No previous meetings between these clubs are stored yet.
            </p>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontSize: 14,
                  gap: 8,
                }}
              >
                <span>
                  <strong style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 34, color: "var(--sky)", lineHeight: 1 }}>
                    {headToHead.homeWins}
                  </strong>
                  {match.homeShort} wins
                </span>
                <span>
                  <strong style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 34, color: "var(--text)", lineHeight: 1 }}>
                    {headToHead.draws}
                  </strong>
                  Draws
                </span>
                <span>
                  <strong style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 34, color: "var(--gold)", lineHeight: 1 }}>
                    {headToHead.awayWins}
                  </strong>
                  {match.awayShort} wins
                </span>
              </div>
              <div style={{ display: "flex", gap: 4, height: 8 }}>
                <span style={{ flex: Math.max(headToHead.homeWins, 0.2), background: "var(--sky)", borderRadius: 4 }} />
                <span style={{ flex: Math.max(headToHead.draws, 0.2), background: "#8A9892", borderRadius: 4 }} />
                <span style={{ flex: Math.max(headToHead.awayWins, 0.2), background: "var(--gold)", borderRadius: 4 }} />
              </div>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                From {headToHead.meetings} stored {headToHead.meetings === 1 ? "meeting" : "meetings"}.
              </span>
            </>
          )}
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>
            TEAM NEWS
          </h2>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Confirmed line-ups are published about an hour before kick-off and appear in the Match Centre as soon as
            the provider sends them.
          </p>
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>
            MATCH INFO
          </h2>
          <span style={{ color: "var(--text-muted)" }}>Kick-off: {formatDateTime(match.kickoffIso)}</span>
          {match.venue && <span style={{ color: "var(--text-muted)" }}>Venue: {match.venue}</span>}
          <span style={{ color: "var(--text-muted)" }}>
            Video: {match.hasStream ? "A partner feed is listed for this match." : "No video feed is listed for this match."}
          </span>
        </section>
      </div>

      <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 className="tl-h2" style={{ fontSize: 24 }}>
          WHO WILL WIN?
        </h2>
        {pollRows.map((opt) => {
          const picked = votedChoice === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => submitVote(opt.key)}
              disabled={voting}
              style={{
                position: "relative",
                overflow: "hidden",
                minHeight: 52,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                padding: "0 20px",
                borderRadius: 26,
                border: `1px solid ${picked ? "var(--lime)" : "var(--border-strong)"}`,
                background: "var(--bg)",
                color: "var(--text)",
                fontSize: 16,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: poll.total > 0 ? `${opt.pct}%` : "0%",
                  background: picked ? "rgba(200,242,60,0.28)" : "rgba(255,255,255,0.08)",
                  transition: "width 0.3s ease",
                }}
              />
              <span style={{ position: "relative" }}>{opt.label}</span>
              <span style={{ position: "relative", fontWeight: 800 }}>
                {poll.total > 0 ? `${opt.pct}%` : "Vote"}
              </span>
            </button>
          );
        })}
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          {poll.total > 0
            ? `${poll.total} ${poll.total === 1 ? "vote" : "votes"} recorded so far.`
            : "No votes yet — be the first."}
        </span>
      </section>
    </main>
  );
}
