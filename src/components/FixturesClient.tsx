"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Calendar } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";

export interface FixtureItem {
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
  liveMinute: string | null;
  kickoffIso: string;
  competitionSlug: string;
  competitionName: string;
  streamable: boolean;
}

export function FixturesClient({ initialMatches }: { initialMatches: FixtureItem[] }) {
  const { openModal, spoilerFree, setPlayerPreference } = useApp();
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [streamableOnly, setStreamableOnly] = useState(false);
  const [hideScores, setHideScores] = useState(spoilerFree);
  const [customDate, setCustomDate] = useState("");

  // Build 7 day pills around today
  const dayOptions = useMemo(() => {
    const base = new Date();
    const list: Array<{ key: string; dow: string; num: string }> = [
      { key: "all", dow: "All", num: "7d" },
    ];
    for (let offset = -1; offset <= 4; offset++) {
      const d = new Date(base.getTime() + offset * 86_400_000);
      const iso = d.toISOString().slice(0, 10);
      const dow =
        offset === 0
          ? "Today"
          : new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d);
      const num = String(d.getUTCDate());
      list.push({ key: iso, dow, num });
    }
    return list;
  }, []);

  const filtered = useMemo(() => {
    const activeDate = customDate || (selectedDay !== "all" ? selectedDay : null);
    return initialMatches.filter((m) => {
      if (streamableOnly && !m.streamable) return false;
      if (activeDate) {
        return m.kickoffIso.slice(0, 10) === activeDate;
      }
      return true;
    });
  }, [initialMatches, selectedDay, streamableOnly, customDate]);

  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; slug: string; games: FixtureItem[] }>();
    for (const m of filtered) {
      const group = map.get(m.competitionSlug) ?? {
        name: m.competitionName,
        slug: m.competitionSlug,
        games: [],
      };
      group.games.push(m);
      map.set(m.competitionSlug, group);
    }
    return Array.from(map.values());
  }, [filtered]);

  return (
    <main className="tl-main tl-main-narrow">
      <h1 className="tl-h1">FIXTURES AND RESULTS</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "stretch" }}>
        {dayOptions.map((d) => {
          const active = !customDate && selectedDay === d.key;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => {
                setCustomDate("");
                setSelectedDay(d.key);
              }}
              style={{
                minWidth: 82,
                minHeight: 64,
                borderRadius: 18,
                border: `1px solid ${active ? "var(--lime)" : "var(--border)"}`,
                background: active ? "var(--lime)" : "var(--surface)",
                color: active ? "#0B0F0E" : "var(--text)",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.85 }}>{d.dow}</span>
              <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22 }}>
                {d.num}
              </span>
            </button>
          );
        })}

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            minHeight: 64,
            padding: "0 16px",
            border: "1px solid var(--border-strong)",
            borderRadius: 18,
            background: "var(--surface)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Calendar size={18} aria-hidden="true" />
          <input
            type="date"
            aria-label="Pick a date"
            value={customDate}
            onChange={(e) => setCustomDate(e.target.value)}
            style={{
              background: "transparent",
              border: 0,
              color: "var(--text)",
              fontWeight: 600,
            }}
          />
        </label>
      </div>

      <div className="tl-section-head">
        <span style={{ color: "var(--text-muted)" }}>
          Times shown in West Africa Time (WAT)
        </span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <label
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              minHeight: 42,
              padding: "0 16px",
              borderRadius: 21,
              background: "var(--surface)",
              border: "1px solid var(--border)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={streamableOnly}
              onChange={(e) => setStreamableOnly(e.target.checked)}
            />
            <span>Streamable only</span>
          </label>
          <label
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              minHeight: 42,
              padding: "0 16px",
              borderRadius: 21,
              background: "var(--surface)",
              border: "1px solid var(--border)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={hideScores}
              onChange={(e) => {
                setHideScores(e.target.checked);
                setPlayerPreference({ spoilerFree: e.target.checked });
              }}
            />
            <span>Hide scores</span>
          </label>
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <strong>No matches found for this date filter</strong>
          <span style={{ color: "var(--text-muted)" }}>
            Try selecting All 7d to view every live, upcoming, and finished fixture.
          </span>
          <div>
            <button
              type="button"
              className="tl-btn tl-btn-primary"
              onClick={() => {
                setCustomDate("");
                setSelectedDay("all");
                setStreamableOnly(false);
              }}
            >
              Reset filters
            </button>
          </div>
        </div>
      ) : (
        grouped.map((g) => (
          <section key={g.slug} className="tl-card" style={{ overflow: "hidden" }}>
            <div
              style={{
                padding: "14px 20px",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Link
                href={`/competitions/${g.slug}`}
                style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text)" }}
              >
                <span className="tl-bar" style={{ height: 22 }} />
                <h2 className="tl-h2" style={{ fontSize: 23 }}>
                  {g.name}
                </h2>
              </Link>
              <span style={{ fontSize: 13, color: "var(--text-subtle)" }}>
                {g.games.length} matches
              </span>
            </div>

            {g.games.map((m) => {
              const isLive = m.status === "live";
              const isUpcoming = m.status === "upcoming";
              const kickoffTime = new Intl.DateTimeFormat("en-NG", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
                timeZone: "Africa/Lagos",
              }).format(new Date(m.kickoffIso));

              const ctaLabel = isLive ? "Watch" : isUpcoming ? "Preview" : "Replay";
              const ctaHref = isLive
                ? `/watch/${m.id}`
                : isUpcoming
                ? `/match/${m.id}`
                : `/watch/${m.id}`;

              return (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 12,
                    alignItems: "center",
                    padding: "12px 20px",
                    borderBottom: "1px solid #1D2823",
                  }}
                >
                  <span
                    style={{
                      width: 64,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minHeight: 30,
                      borderRadius: 15,
                      background: isLive ? "var(--coral)" : "var(--surface-3)",
                      color: isLive ? "#0B0F0E" : "var(--text)",
                      fontWeight: 800,
                      fontSize: 13,
                    }}
                  >
                    {isLive ? m.liveMinute ?? "LIVE" : isUpcoming ? kickoffTime : "FT"}
                  </span>

                  <Link
                    href={`/teams/${m.homeSlug}`}
                    style={{
                      flex: "1 1 140px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 10,
                      fontWeight: 600,
                      color: "var(--text)",
                    }}
                  >
                    <span>{m.homeName}</span>
                    <ClubBadge name={m.homeName} shortCode={m.homeShort} logo={m.homeLogo} color={m.homeColor} size={26} />
                  </Link>

                  <strong
                    style={{
                      width: 64,
                      textAlign: "center",
                      fontFamily: "var(--font-display)",
                      fontWeight: 800,
                      fontSize: 25,
                    }}
                  >
                    {isUpcoming
                      ? "v"
                      : hideScores
                      ? "• – •"
                      : `${m.homeScore ?? 0}–${m.awayScore ?? 0}`}
                  </strong>

                  <Link
                    href={`/teams/${m.awaySlug}`}
                    style={{
                      flex: "1 1 140px",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontWeight: 600,
                      color: "var(--text)",
                    }}
                  >
                    <ClubBadge name={m.awayName} shortCode={m.awayShort} logo={m.awayLogo} color={m.awayColor} size={26} />
                    <span>{m.awayName}</span>
                  </Link>

                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Link
                      href={ctaHref}
                      className={isLive ? "tl-btn tl-btn-primary" : "tl-btn tl-btn-secondary"}
                      style={{ minHeight: 40, padding: "0 18px", fontSize: 14 }}
                    >
                      {ctaLabel}
                    </Link>
                    <button
                      type="button"
                      aria-label={`Set reminder for ${m.homeName} v ${m.awayName}`}
                      onClick={() =>
                        openModal({
                          type: "remind",
                          matchId: m.id,
                          title: `${m.homeName} v ${m.awayName}`,
                          kickoffIso: m.kickoffIso,
                          competition: m.competitionName,
                        })
                      }
                      className="tl-icon-btn"
                      style={{ width: 40, height: 40 }}
                    >
                      <Bell size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        ))
      )}
    </main>
  );
}
