import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { articles, matches, teams, videos } from "@/db/schema";
import { getTeamProfile, makeShortCode } from "@/lib/football-api/sportscore";
import { ClubBadge } from "@/components/ClubBadge";
import { FollowButton } from "@/components/FollowButton";

export const dynamic = "force-dynamic";

export default async function TeamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [[dbTeam], dbMatches, teamVideos, teamArticles, liveProfile] =
    await Promise.all([
      db.select().from(teams).where(eq(teams.slug, slug)).limit(1),
      db
        .select()
        .from(matches)
        .where(or(eq(matches.homeSlug, slug), eq(matches.awaySlug, slug)))
        .orderBy(desc(matches.kickoffAt))
        .limit(12),
      db.select().from(videos).limit(4),
      db
        .select()
        .from(articles)
        .where(eq(articles.teamSlug, slug))
        .limit(3),
      getTeamProfile(slug, 12),
    ]);

  const team =
    dbTeam ??
    (liveProfile
      ? {
          slug: liveProfile.team.slug,
          name: liveProfile.team.name,
          shortCode: makeShortCode(liveProfile.team.name),
          logo: liveProfile.team.logo ?? "",
          country: liveProfile.team.country ?? "",
          primaryColor: "#6FB7FF",
          competitionSlug:
            liveProfile.matches[0]?.competition_slug ?? "english-premier-league",
          squadJson: liveProfile.squad ?? [],
        }
      : null);

  if (!team) notFound();

  const squad = (
    liveProfile?.squad && liveProfile.squad.length > 0
      ? liveProfile.squad
      : team.squadJson ?? []
  ) as Array<{
    name: string;
    slug: string;
    logo?: string;
    position: string;
    position_code?: string;
    country?: string;
    age?: number;
  }>;

  const liveMatch = dbMatches.find((m) => m.status === "live");
  const nextMatch = dbMatches.find((m) => m.status === "upcoming");
  const lastMatch = dbMatches.find((m) => m.status === "finished");

  return (
    <div>
      <div
        style={{
          background: "linear-gradient(135deg, #123824, #0F231B)",
          borderBottom: "1px solid var(--border)",
          padding: "36px 28px",
        }}
      >
        <div
          style={{
            maxWidth: "var(--max-width)",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            gap: 24,
            alignItems: "center",
          }}
        >
          <ClubBadge
            name={team.name}
            shortCode={team.shortCode}
            logo={team.logo}
            color={team.primaryColor}
            size={104}
            ring
          />
          <div style={{ flex: "1 1 280px" }}>
            <h1 className="tl-h1">{team.name.toUpperCase()}</h1>
            <span style={{ color: "#DDE5E1" }}>
              {team.country || "Club"} ·{" "}
              {team.competitionSlug ? (
                <Link href={`/competitions/${team.competitionSlug}`}>
                  View league table
                </Link>
              ) : (
                "Official Squad & Fixtures"
              )}
            </span>
          </div>
          <FollowButton
            entityType="team"
            entitySlug={team.slug}
            entityName={team.name}
            entityMeta={team.country || "Football club"}
          />
        </div>
      </div>

      <main className="tl-main">
        {/* Highlighted Club Fixtures */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
          {liveMatch && (
            <Link
              href={`/watch/${liveMatch.id}`}
              className="tl-card tl-card-pad tl-card-hover"
              style={{ borderColor: "var(--coral)", color: "var(--text)" }}
            >
              <strong style={{ color: "var(--coral)" }}>
                LIVE {liveMatch.liveMinute ?? ""}
              </strong>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 28 }}>
                {liveMatch.homeName} {liveMatch.homeScore ?? 0}–{liveMatch.awayScore ?? 0}{" "}
                {liveMatch.awayName}
              </div>
            </Link>
          )}
          {nextMatch && (
            <Link
              href={`/match/${nextMatch.id}`}
              className="tl-card tl-card-pad tl-card-hover"
              style={{ color: "var(--text)" }}
            >
              <strong style={{ color: "var(--lime)" }}>
                NEXT · {new Date(nextMatch.kickoffAt).toLocaleDateString()}
              </strong>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 28 }}>
                {nextMatch.homeName} v {nextMatch.awayName}
              </div>
            </Link>
          )}
          {lastMatch && (
            <Link
              href={`/watch/${lastMatch.id}`}
              className="tl-card tl-card-pad tl-card-hover"
              style={{ color: "var(--text)" }}
            >
              <strong style={{ color: "var(--text-muted)" }}>LAST MATCH · FT</strong>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 28 }}>
                {lastMatch.homeName} {lastMatch.homeScore ?? 0}–{lastMatch.awayScore ?? 0}{" "}
                {lastMatch.awayName}
              </div>
            </Link>
          )}
        </div>

        {/* Squad */}
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tl-h2">SQUAD ({squad.length})</h2>
          {squad.length === 0 ? (
            <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
              Detailed roster information is updating from SportScore.
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
              {squad.map((p, idx) => (
                <Link
                  key={p.slug || `${p.name}-${idx}`}
                  href={`/players/${p.slug}`}
                  className="tl-card tl-card-hover"
                  style={{
                    padding: 14,
                    color: "var(--text)",
                    display: "flex",
                    gap: 12,
                    alignItems: "center",
                  }}
                >
                  <ClubBadge
                    name={p.name}
                    shortCode={p.position_code || p.position.slice(0, 2).toUpperCase()}
                    logo={p.logo}
                    color="var(--lime)"
                    size={42}
                  />
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <strong style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {p.name}
                    </strong>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      {p.position}
                      {p.age ? ` · ${p.age}y` : ""}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Club Videos & News */}
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 className="tl-h2">CLUB VIDEOS &amp; COVERAGE</h2>
          <div className="tl-card-grid">
            {teamVideos.map((v) => (
              <Link
                key={v.slug}
                href={`/replay/${v.slug}`}
                className="tl-card tl-card-hover"
                style={{
                  height: 156,
                  backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.15), rgba(11,15,14,0.92)), url(${v.thumbnail})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  display: "flex",
                  alignItems: "flex-end",
                  padding: 14,
                  color: "var(--text)",
                  fontWeight: 700,
                }}
              >
                {v.title}
              </Link>
            ))}
            {teamArticles.map((a) => (
              <Link
                key={a.slug}
                href={`/news/${a.slug}`}
                className="tl-card tl-card-hover"
                style={{
                  height: 156,
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-end",
                  color: "var(--text)",
                }}
              >
                <span style={{ fontSize: 12, color: "var(--lime)", fontWeight: 700 }}>{a.tag}</span>
                <strong>{a.title}</strong>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
