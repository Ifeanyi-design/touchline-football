"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CalendarPlus } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";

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
  };
  homeForm: string[];
  awayForm: string[];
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

function formatCountdown(targetIso: string) {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return "SOON";
  const hrs = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function MatchPreviewClient({
  match,
  homeForm,
  awayForm,
  initialPoll,
}: MatchPreviewClientProps) {
  const { openModal, showToast } = useApp();
  const [countdown, setCountdown] = useState(() => formatCountdown(match.kickoffIso));
  const [poll, setPoll] = useState(initialPoll);
  const [votedChoice, setVotedChoice] = useState<"home" | "draw" | "away" | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(formatCountdown(match.kickoffIso));
    }, 1000);
    return () => clearInterval(id);
  }, [match.kickoffIso]);

  async function submitVote(choice: "home" | "draw" | "away") {
    setVotedChoice(choice);
    const res = await fetch(`/api/matches/${match.id}/poll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choice }),
    });
    if (res.ok) {
      const json = await res.json();
      setPoll(json.poll);
      showToast("Vote recorded");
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

  const pollRows: Array<{
    key: "home" | "draw" | "away";
    label: string;
    pct: number;
  }> = [
    { key: "home", label: match.homeName, pct: poll.homePct },
    { key: "draw", label: "Draw", pct: poll.drawPct },
    { key: "away", label: match.awayName, pct: poll.awayPct },
  ];

  return (
    <main className="tl-main tl-main-narrow">
      <section
        className="tl-card"
        style={{
          padding: "36px 28px",
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          alignItems: "center",
          backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.45), rgba(11,15,14,0.95)), url(${match.heroImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <span className="tl-pill tl-pill-free">
          {match.competitionName}
          {match.round ? ` · ${match.round}` : ""}
          {match.venue ? ` · ${match.venue}` : ""}
        </span>

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "clamp(18px, 5vw, 46px)" }}>
          <Link href={`/teams/${match.homeSlug}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, color: "var(--text)" }}>
            <ClubBadge name={match.homeName} shortCode={match.homeShort} logo={match.homeLogo} color={match.homeColor} size={96} ring />
            <strong style={{ fontSize: 18 }}>{match.homeName}</strong>
          </Link>

          <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "center" }}>
            <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
              Kick-off in
            </span>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: "clamp(2.75rem, 5vw, 4rem)",
                color: "var(--lime)",
                lineHeight: 1,
                letterSpacing: "0.04em",
              }}
            >
              {countdown}
            </div>
          </div>

          <Link href={`/teams/${match.awaySlug}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, color: "var(--text)" }}>
            <ClubBadge name={match.awayName} shortCode={match.awayShort} logo={match.awayLogo} color={match.awayColor} size={96} ring />
            <strong style={{ fontSize: 18 }}>{match.awayName}</strong>
          </Link>
        </div>

        <h1 className="tl-h1" style={{ fontSize: "clamp(1.75rem, 3vw, 2.3rem)" }}>
          {match.homeName.toUpperCase()} v {match.awayName.toUpperCase()}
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
            Open match room
          </Link>
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 18 }}>
        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>RECENT FORM</h2>
          {[
            { name: match.homeName, form: homeForm },
            { name: match.awayName, form: awayForm },
          ].map((team) => (
            <div key={team.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <strong>{team.name}</strong>
              <span style={{ display: "flex", gap: 6 }}>
                {team.form.map((ch, idx) => (
                  <span
                    key={idx}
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
            </div>
          ))}
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>HEAD TO HEAD</h2>
          <div style={{ display: "flex", justifyContent: "space-between", textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
            <span>
              <strong style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 36, color: "var(--sky)", lineHeight: 1 }}>6</strong>
              {match.homeShort} wins
            </span>
            <span>
              <strong style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 36, color: "var(--text)", lineHeight: 1 }}>3</strong>
              Draws
            </span>
            <span>
              <strong style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 36, color: "var(--gold)", lineHeight: 1 }}>2</strong>
              {match.awayShort} wins
            </span>
          </div>
          <div style={{ display: "flex", gap: 4, height: 8 }}>
            <span style={{ flex: 6, background: "var(--sky)", borderRadius: 4 }} />
            <span style={{ flex: 3, background: "#8A9892", borderRadius: 4 }} />
            <span style={{ flex: 2, background: "var(--gold)", borderRadius: 4 }} />
          </div>
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>PREDICTED LINE-UPS</h2>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Confirmed teams appear about one hour before kick-off in the Match Centre.
          </p>
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>MATCH INFO</h2>
          <span style={{ color: "var(--text-muted)" }}>
            Broadcast stream opens 15 minutes before kick-off.
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            Kick-off: {new Date(match.kickoffIso).toUTCString()}
          </span>
        </section>
      </div>

      {/* Interactive Fan Poll backed by PostgreSQL */}
      <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 className="tl-h2" style={{ fontSize: 24 }}>WHO WILL WIN? FAN POLL</h2>
        {pollRows.map((opt) => {
          const picked = votedChoice === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => submitVote(opt.key)}
              style={{
                position: "relative",
                overflow: "hidden",
                minHeight: 52,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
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
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: votedChoice ? `${opt.pct}%` : "0%",
                  background: picked ? "rgba(200,242,60,0.28)" : "rgba(255,255,255,0.08)",
                  transition: "width 0.3s ease",
                }}
              />
              <span style={{ position: "relative" }}>{opt.label}</span>
              <span style={{ position: "relative", fontWeight: 800 }}>
                {votedChoice ? `${opt.pct}%` : "Vote"}
              </span>
            </button>
          );
        })}
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          {votedChoice
            ? `Thanks for voting (${poll.total} total votes recorded).`
            : "Tap a club or draw to cast your vote and view live fan odds."}
        </span>
      </section>
    </main>
  );
}
