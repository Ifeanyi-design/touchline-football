"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { ClubBadge } from "./ClubBadge";
import { useApp } from "./AppProvider";
import {
  dateKey,
  formatTime,
  relativeDayLabel,
  shortCompetitionName,
  todayKey,
} from "@/lib/format";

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
  hasStream: boolean;
  hasCoverage: boolean;
}

type Filter = "all" | "live" | "upcoming" | "finished";

interface DayOption {
  key: string;
  label: string;
  dayNumber: string;
  count: number;
}

const DAY_WINDOW_BEFORE = 3;
const DAY_WINDOW_AFTER = 7;

export function FixturesClient({ initialMatches }: { initialMatches: FixtureItem[] }) {
  const { openModal, spoilerFree, setPlayerPreference } = useApp();

  // Captured once per mount so the day strip cannot shift mid-render.
  const [todayMs] = useState(() => Date.now());

  const byDate = useMemo(() => {
    const map = new Map<string, FixtureItem[]>();
    for (const match of initialMatches) {
      const key = dateKey(match.kickoffIso);
      const bucket = map.get(key);
      if (bucket) bucket.push(match);
      else map.set(key, [match]);
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());
    }
    return map;
  }, [initialMatches]);

  const dayOptions = useMemo<DayOption[]>(() => {
    const list: DayOption[] = [];
    for (let offset = -DAY_WINDOW_BEFORE; offset <= DAY_WINDOW_AFTER; offset++) {
      const date = new Date(todayMs + offset * 86_400_000);
      const key = dateKey(date);
      const count = byDate.get(key)?.length ?? 0;
      if (count === 0 && key !== todayKey()) continue;
      list.push({
        key,
        label: relativeDayLabel(key),
        dayNumber: String(date.getDate()),
        count,
      });
    }
    return list;
  }, [byDate, todayMs]);

  // Defaulting to "today" was the single biggest fix on this page: the list used
  // to open on 206 unsorted rows spread across a fortnight.
  const initialDay = useMemo(() => {
    const today = todayKey();
    if ((byDate.get(today)?.length ?? 0) > 0) return today;
    const firstWithMatches = dayOptions.find((option) => option.count > 0);
    return firstWithMatches?.key ?? "all";
  }, [byDate, dayOptions]);

  const [selectedDay, setSelectedDay] = useState<string>(initialDay);
  const [filter, setFilter] = useState<Filter>("all");
  const [hideScores, setHideScores] = useState(spoilerFree);

  const activeDayIndex = dayOptions.findIndex((option) => option.key === selectedDay);

  function shiftDay(direction: -1 | 1) {
    if (dayOptions.length === 0) return;
    const nextIndex = activeDayIndex + direction;
    if (nextIndex < 0 || nextIndex >= dayOptions.length) return;
    setSelectedDay(dayOptions[nextIndex].key);
  }

  const matchesForDay = useMemo(() => {
    if (selectedDay === "all") return initialMatches;
    return byDate.get(selectedDay) ?? [];
  }, [byDate, initialMatches, selectedDay]);

  const visible = useMemo(() => {
    return matchesForDay.filter((match) => {
      if (filter === "all") return true;
      return match.status === filter;
    });
  }, [matchesForDay, filter]);

  // Grouped by competition inside the chosen day, competitions ordered by their
  // earliest kick-off so the biggest game of the day is not buried.
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; slug: string; games: FixtureItem[]; first: number }>();
    for (const match of visible) {
      const existing = map.get(match.competitionSlug);
      const kickoff = new Date(match.kickoffIso).getTime();
      if (existing) {
        existing.games.push(match);
        existing.first = Math.min(existing.first, kickoff);
      } else {
        map.set(match.competitionSlug, {
          name: match.competitionName,
          slug: match.competitionSlug,
          games: [match],
          first: kickoff,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.first - b.first);
  }, [visible]);

  const liveCount = matchesForDay.filter((match) => match.status === "live").length;
  const selectedLabel =
    selectedDay === "all" ? "All fixtures" : relativeDayLabel(selectedDay);

  return (
    <main className="tl-main tl-main-narrow">
      <header className="tl-page-head">
        <div>
          <h1 className="tl-h1">FIXTURES &amp; RESULTS</h1>
          <p className="tl-page-sub">
            {selectedLabel} · {matchesForDay.length} {matchesForDay.length === 1 ? "match" : "matches"}
            {liveCount > 0 ? ` · ${liveCount} live` : ""} · times in WAT
          </p>
        </div>
        <div className="tl-day-nav">
          <button
            type="button"
            className="tl-icon-btn"
            aria-label="Previous day"
            onClick={() => shiftDay(-1)}
            disabled={activeDayIndex <= 0}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="tl-icon-btn"
            aria-label="Next day"
            onClick={() => shiftDay(1)}
            disabled={activeDayIndex < 0 || activeDayIndex >= dayOptions.length - 1}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="tl-day-strip" role="tablist" aria-label="Choose a matchday">
        {dayOptions.map((option) => {
          const active = option.key === selectedDay;
          return (
            <button
              key={option.key}
              type="button"
              role="tab"
              aria-selected={active}
              className="tl-day-pill"
              onClick={() => setSelectedDay(option.key)}
            >
              <span className="tl-day-pill-label">
                {option.label === "Today" || option.label === "Tomorrow"
                  ? option.label
                  : option.label.split(",")[0].slice(0, 3)}
              </span>
              <span className="tl-day-pill-num">{option.dayNumber}</span>
              <span className="tl-day-pill-count">{option.count || "–"}</span>
            </button>
          );
        })}
      </div>

      <div className="tl-filter-bar">
        <div className="tl-pill-tabs" role="group" aria-label="Filter by status">
          {(
            [
              ["all", "All"],
              ["live", "Live"],
              ["upcoming", "Upcoming"],
              ["finished", "Results"],
            ] as Array<[Filter, string]>
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              className="tl-pill-tab"
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="tl-filter-toggles">
          <label className="tl-check-pill">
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
          <label className="tl-check-pill">
            <Calendar size={16} aria-hidden="true" />
            <input
              type="date"
              aria-label="Jump to a date"
              value={selectedDay === "all" ? "" : selectedDay}
              onChange={(e) => {
                if (e.target.value) setSelectedDay(e.target.value);
              }}
              className="tl-date-input"
            />
          </label>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="tl-card tl-card-pad tl-empty">
          <strong>No matches {filter === "all" ? "on this day" : `with status “${filter}”`}</strong>
          <p>
            Pick another day above, or switch the filter back to All. Fixtures are published by the data provider as
            soon as they are scheduled.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="tl-btn tl-btn-primary"
              onClick={() => {
                setFilter("all");
                setSelectedDay(initialDay);
              }}
            >
              Reset
            </button>
            <Link href="/live" className="tl-btn tl-btn-secondary">
              See what is live
            </Link>
          </div>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.slug} className="tl-card tl-fixture-group">
            <div className="tl-group-head">
              <Link href={`/competitions/${group.slug}`} className="tl-group-title">
                <span className="tl-bar" aria-hidden="true" />
                <h2 className="tl-h2">{shortCompetitionName(group.name)}</h2>
              </Link>
              <span className="tl-group-count">
                {group.games.length} {group.games.length === 1 ? "match" : "matches"}
              </span>
            </div>

            {group.games.map((match) => (
              <FixtureRow
                key={match.id}
                match={match}
                hideScores={hideScores}
                onRemind={() =>
                  openModal({
                    type: "remind",
                    matchId: match.id,
                    title: `${match.homeName} v ${match.awayName}`,
                    kickoffIso: match.kickoffIso,
                    competition: match.competitionName,
                  })
                }
              />
            ))}
          </section>
        ))
      )}
    </main>
  );
}

function FixtureRow({
  match,
  hideScores,
  onRemind,
}: {
  match: FixtureItem;
  hideScores: boolean;
  onRemind: () => void;
}) {
  const isLive = match.status === "live";
  const isUpcoming = match.status === "upcoming";
  const showScore = !hideScores && !isUpcoming;

  const timeLabel = isLive ? match.liveMinute ?? "LIVE" : isUpcoming ? formatTime(match.kickoffIso) : "FT";

  const primary = isUpcoming
    ? { href: `/match/${match.id}`, label: "Preview" }
    : { href: `/watch/${match.id}`, label: isLive && match.hasStream ? "Watch" : "Match centre" };

  return (
    <div className="tl-fixture-row">
      <span className={isLive ? "tl-fixture-time tl-fixture-time-live" : "tl-fixture-time"}>{timeLabel}</span>

      <div className="tl-fixture-teams">
        <Link href={`/teams/${match.homeSlug}`} className="tl-fixture-team">
          <ClubBadge
            name={match.homeName}
            shortCode={match.homeShort}
            logo={match.homeLogo}
            color={match.homeColor}
            size={24}
          />
          <span className="tl-fixture-name">{match.homeName}</span>
          <strong className="tl-fixture-score">{showScore ? match.homeScore ?? 0 : "–"}</strong>
        </Link>

        <Link href={`/teams/${match.awaySlug}`} className="tl-fixture-team">
          <ClubBadge
            name={match.awayName}
            shortCode={match.awayShort}
            logo={match.awayLogo}
            color={match.awayColor}
            size={24}
          />
          <span className="tl-fixture-name">{match.awayName}</span>
          <strong className="tl-fixture-score">{showScore ? match.awayScore ?? 0 : "–"}</strong>
        </Link>
      </div>

      <div className="tl-fixture-cta">
        <Link
          href={primary.href}
          className={isLive ? "tl-btn tl-btn-primary tl-fixture-btn" : "tl-btn tl-btn-secondary tl-fixture-btn"}
        >
          {primary.label}
        </Link>
        <button
          type="button"
          aria-label={`Set a reminder for ${match.homeName} v ${match.awayName}`}
          onClick={onRemind}
          className="tl-icon-btn tl-fixture-bell"
        >
          <Bell size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
