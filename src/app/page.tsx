import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { Bell, Play, Radio } from "lucide-react";
import { db } from "@/db";
import { articles, matches, standingsCache, videos } from "@/db/schema";
import type { SportScoreStandingRow } from "@/lib/football-api/sportscore";
import { ClubBadge } from "@/components/ClubBadge";
import { CatchUpRail } from "@/components/CatchUpRail";
import { StandingsTable } from "@/components/StandingsTable";
import { getCurrentUser } from "@/lib/auth";
import { ensureFreshData } from "@/lib/football-api/freshness";
import { formatTime, shortCompetitionName } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  ensureFreshData();

  const [user, liveRows, upcomingRows, finishedRows, clipRows, newsRows, [eplStandings]] =
    await Promise.all([
      getCurrentUser(),
      db
        .select()
        .from(matches)
        .where(eq(matches.status, "live"))
        .orderBy(asc(matches.featuredRank), asc(matches.kickoffAt))
        .limit(6),
      db
        .select()
        .from(matches)
        .where(eq(matches.status, "upcoming"))
        .orderBy(asc(matches.kickoffAt))
        .limit(6),
      db
        .select()
        .from(matches)
        .where(eq(matches.status, "finished"))
        .orderBy(desc(matches.kickoffAt))
        .limit(4),
      db.select().from(videos).orderBy(desc(videos.createdAt)).limit(4),
      db.select().from(articles).orderBy(desc(articles.publishedAt)).limit(4),
      db
        .select()
        .from(standingsCache)
        .where(eq(standingsCache.competitionSlug, "english-premier-league"))
        .limit(1),
    ]);

  const hero = liveRows[0] ?? upcomingRows[0] ?? finishedRows[0];
  const tickerMatches = [
    ...liveRows.slice(0, 3),
    ...upcomingRows.slice(0, 2),
    ...finishedRows.slice(0, 1),
  ];
  const eplTables = (eplStandings?.tablesJson ?? []) as Array<{ rows: SportScoreStandingRow[] }>;
  const tableRows = eplTables[0]?.rows ?? [];

  return (
    <main className="tl-main">
      <h1 className="tl-sr-only">Touchline — live football scores, fixtures and match centre</h1>

      {tickerMatches.length > 0 && (
        <section aria-label="Live scores ticker" className="tl-ticker">
          {tickerMatches.map((m) => {
            const isLive = m.status === "live";
            const href = isLive
              ? `/watch/${m.id}`
              : m.status === "upcoming"
                ? `/match/${m.id}`
                : `/watch/${m.id}`;
            return (
              <Link key={m.id} href={href} className="tl-ticker-chip">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                      color: isLive ? "var(--coral)" : "var(--text-muted)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {isLive
                      ? `LIVE ${m.liveMinute ?? ""}`
                      : m.status === "upcoming"
                        ? formatTime(m.kickoffAt)
                        : "FULL TIME"}
                  </span>
                  <span className="tl-ticker-comp" style={{ fontSize: 11, color: "var(--text-subtle)" }}>
                    {shortCompetitionName(m.competitionName)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, fontWeight: 600 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                    <ClubBadge name={m.homeName} shortCode={m.homeShort} logo={m.homeLogo} color={m.homeColor} size={20} />
                    {m.homeShort}
                  </span>
                  <strong style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>
                    {m.homeScore ?? "-"}
                  </strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, fontWeight: 600 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                    <ClubBadge name={m.awayName} shortCode={m.awayShort} logo={m.awayLogo} color={m.awayColor} size={20} />
                    {m.awayShort}
                  </span>
                  <strong style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>
                    {m.awayScore ?? "-"}
                  </strong>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      <section className="tl-hero-grid">
        {hero ? (
          <div
            className="tl-hero-card"
            style={{
              position: "relative",
              borderRadius: 26,
              overflow: "hidden",
              border: "1px solid var(--border)",
              backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.28) 0%, rgba(11,15,14,0.6) 45%, rgba(11,15,14,0.96) 100%), url(/images/hero-stadium.jpg)`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className={hero.status === "live" ? "tl-pill tl-pill-live" : "tl-pill tl-pill-free"}>
                {hero.status === "live" && <span className="tl-live-dot" />}
                {hero.status === "live"
                  ? `LIVE · ${hero.liveMinute ?? "ON AIR"}`
                  : hero.status === "upcoming"
                    ? `${formatTime(hero.kickoffAt)} · UP NEXT`
                    : "FULL TIME"}
              </span>
              <span className="tl-pill tl-pill-free">{hero.competitionName}</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18, alignItems: "center", textAlign: "center" }}>
              <div className="tl-hero-matchup">
                <Link
                  href={`/teams/${hero.homeSlug}`}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "var(--text)" }}
                >
                  <ClubBadge
                    name={hero.homeName}
                    shortCode={hero.homeShort}
                    logo={hero.homeLogo}
                    color={hero.homeColor}
                    size={64}
                    ring
                  />
                  <strong style={{ fontSize: 16, lineHeight: 1.2 }}>{hero.homeName}</strong>
                </Link>

                <div
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 800,
                    fontSize: "clamp(2.2rem, 5.5vw, 4rem)",
                    lineHeight: 1,
                    letterSpacing: "0.04em",
                    textShadow: "0 4px 20px rgba(0,0,0,0.65)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {hero.status === "upcoming" ? "v" : `${hero.homeScore ?? 0} – ${hero.awayScore ?? 0}`}
                </div>

                <Link
                  href={`/teams/${hero.awaySlug}`}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "var(--text)" }}
                >
                  <ClubBadge
                    name={hero.awayName}
                    shortCode={hero.awayShort}
                    logo={hero.awayLogo}
                    color={hero.awayColor}
                    size={64}
                    ring
                  />
                  <strong style={{ fontSize: 16, lineHeight: 1.2 }}>{hero.awayName}</strong>
                </Link>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", alignItems: "center" }}>
                <Link
                  href={hero.status === "upcoming" ? `/match/${hero.id}` : `/watch/${hero.id}`}
                  className="tl-btn tl-btn-primary"
                >
                  <Play size={17} fill="#0B0F0E" aria-hidden="true" />
                  {hero.status === "upcoming" ? "Match preview" : hero.status === "live" ? "Match centre" : "Watch replay"}
                </Link>
                <Link href={`/watch/${hero.id}?tab=Stats`} className="tl-btn tl-btn-secondary">
                  Stats &amp; timeline
                </Link>
              </div>
              <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
                {hero.competitionName}
                {hero.round ? ` · ${hero.round}` : ""}
                {hero.venue ? ` · ${hero.venue}` : ""}
              </span>
            </div>
          </div>
        ) : (
          <div className="tl-card tl-card-pad tl-empty" style={{ justifyContent: "center", minHeight: 280 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 28 }}>
              NO MATCHES SCHEDULED
            </strong>
            <p>
              The data provider has no fixtures loaded yet. Run a sync from the staff console, or check back once the
              next matchday is published.
            </p>
            <Link href="/fixtures" className="tl-btn tl-btn-primary">
              Browse fixtures
            </Link>
          </div>
        )}

        <aside className="tl-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <h2 className="tl-h2" style={{ fontSize: 24 }}>
              UP NEXT
            </h2>
            <Link href="/fixtures" style={{ fontSize: 14, fontWeight: 700 }}>
              All fixtures
            </Link>
          </div>
          {upcomingRows.length === 0 ? (
            <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
              No upcoming fixtures are scheduled right now.
            </span>
          ) : (
            upcomingRows.slice(0, 4).map((m) => (
              <Link
                key={m.id}
                href={`/match/${m.id}`}
                className="tl-card-hover"
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                  padding: 12,
                  borderRadius: 16,
                  background: "var(--surface-2)",
                  color: "var(--text)",
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 62,
                    height: 46,
                    borderRadius: 12,
                    background: "var(--bg)",
                    fontFamily: "var(--font-display)",
                    fontWeight: 800,
                    fontSize: 21,
                    color: "var(--lime)",
                    flexShrink: 0,
                  }}
                >
                  {formatTime(m.kickoffAt)}
                </span>
                <span style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <strong style={{ fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {m.homeName} v {m.awayName}
                  </strong>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {shortCompetitionName(m.competitionName)}
                  </span>
                </span>
                <Bell size={18} color="#B9C5BF" aria-hidden="true" />
              </Link>
            ))
          )}
        </aside>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="tl-section-head">
          <div className="tl-section-title">
            <span className="tl-bar tl-bar-coral" aria-hidden="true" />
            <h2 className="tl-h2">LIVE NOW</h2>
          </div>
          <Link href="/live" style={{ fontWeight: 700 }}>
            See all live
          </Link>
        </div>

        {liveRows.length === 0 ? (
          <div className="tl-card tl-card-pad tl-empty">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Radio size={20} aria-hidden="true" color="var(--text-muted)" />
              <strong>No matches are live right now</strong>
            </div>
            <p>
              Live scores appear here the moment a match kicks off. In the meantime, the full schedule and latest
              results are one tap away.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href="/fixtures" className="tl-btn tl-btn-primary">
                Today&apos;s fixtures
              </Link>
              <Link href="/competitions" className="tl-btn tl-btn-secondary">
                Browse competitions
              </Link>
            </div>
          </div>
        ) : (
          <div className="tl-card-grid">
            {liveRows.slice(0, 4).map((m) => (
              <Link
                key={m.id}
                href={`/watch/${m.id}`}
                className="tl-card tl-card-hover"
                style={{ overflow: "hidden", color: "var(--text)", display: "flex", flexDirection: "column" }}
              >
                <div
                  style={{
                    position: "relative",
                    height: 156,
                    padding: 12,
                    backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.2), rgba(11,15,14,0.88)), url(${m.heroImage})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <span className="tl-pill tl-pill-live">LIVE {m.liveMinute ?? ""}</span>
                  <span className="tl-pill tl-pill-free">{shortCompetitionName(m.competitionName)}</span>
                  <span
                    style={{
                      position: "absolute",
                      left: 14,
                      bottom: 10,
                      fontFamily: "var(--font-display)",
                      fontWeight: 800,
                      fontSize: 32,
                    }}
                  >
                    {m.homeScore ?? 0} – {m.awayScore ?? 0}
                  </span>
                </div>
                <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 4 }}>
                  <strong style={{ fontSize: 16 }}>
                    {m.homeName} v {m.awayName}
                  </strong>
                  <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    {m.streamEmbedUrl ? "Video available" : "Score and match centre"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <CatchUpRail items={clipRows} />

      <section className="tl-split-grid">
        <StandingsTable
          title="ENGLISH PREMIER LEAGUE TABLE"
          rows={tableRows}
          compact
          fullLinkHref="/competitions/english-premier-league"
        />

        <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <h2 className="tl-h2" style={{ fontSize: 26 }}>
              LATEST NEWS
            </h2>
            <Link href="/news" style={{ fontSize: 14, fontWeight: 700 }}>
              All news
            </Link>
          </div>
          {newsRows.map((n) => (
            <Link
              key={n.slug}
              href={`/news/${n.slug}`}
              className="tl-card-hover"
              style={{
                display: "flex",
                gap: 14,
                alignItems: "center",
                padding: 8,
                borderRadius: 14,
                color: "var(--text)",
              }}
            >
              <span
                style={{
                  flex: "0 0 104px",
                  height: 72,
                  borderRadius: 12,
                  backgroundImage: `url(${n.image})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <strong style={{ fontSize: 15, lineHeight: 1.28 }}>{n.title}</strong>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  {n.tag} · {n.readTime}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section
        style={{
          borderRadius: 24,
          padding: 30,
          background: "linear-gradient(120deg, #1C3A12, #123824 60%, #0F2A22)",
          border: "1px solid #3F6B2A",
          display: "flex",
          flexWrap: "wrap",
          gap: 24,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ maxWidth: 620, display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="tl-h2" style={{ fontSize: 34 }}>
            {user ? `WELCOME BACK, ${user.displayName.toUpperCase()}` : "MAKE IT YOUR TOUCHLINE"}
          </h2>
          <p style={{ margin: 0, color: "#DDE5E1" }}>
            {user
              ? "Your followed clubs, watch history, reminders and multiview are ready."
              : "Keep watching as a guest any time. A free account adds these extras."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["Goal alerts", "Follow clubs", "Chat and polls", "Multiview", "Watch history"].map((perk) => (
              <span
                key={perk}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: 36,
                  padding: "0 14px",
                  borderRadius: 18,
                  background: "rgba(11,15,14,0.55)",
                  border: "1px solid #4C7A36",
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                {perk}
              </span>
            ))}
          </div>
        </div>
        <Link
          href={user ? "/my-touchline" : "/auth"}
          className="tl-btn tl-btn-primary"
          style={{ minHeight: 54, padding: "0 30px" }}
        >
          {user ? "Open My Touchline" : "Create free account"}
        </Link>
      </section>
    </main>
  );
}
