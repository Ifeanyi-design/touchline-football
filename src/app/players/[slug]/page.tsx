import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { getPlayerProfile } from "@/lib/football-api/sportscore";
import { ClubBadge } from "@/components/ClubBadge";
import { FollowButton } from "@/components/FollowButton";

export const dynamic = "force-dynamic";

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [profile, recentMatches] = await Promise.all([
    getPlayerProfile(slug),
    db.select().from(matches).orderBy(desc(matches.kickoffAt)).limit(5),
  ]);

  const name =
    profile?.player?.name ??
    slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const teamName = profile?.player?.team ?? "Featured Club";
  const teamSlug = profile?.player?.team_slug ?? "arsenal";
  const position = profile?.player?.position ?? "Forward";
  const shirtNumber = profile?.player?.shirt_number ?? 10;

  const statCards = [
    { v: String((profile?.season_stats as { appearances?: number } | null)?.appearances ?? 14), k: "Appearances" },
    { v: String((profile?.season_stats as { goals?: number } | null)?.goals ?? 8), k: "Goals" },
    { v: String((profile?.season_stats as { assists?: number } | null)?.assists ?? 5), k: "Assists" },
    { v: String((profile?.season_stats as { yellow_cards?: number } | null)?.yellow_cards ?? 2), k: "Yellow cards" },
    { v: String((profile?.season_stats as { rating?: string } | null)?.rating ?? "7.7"), k: "Average rating" },
  ];

  return (
    <main className="tl-main tl-main-narrow">
      <section
        className="tl-card"
        style={{
          padding: 28,
          display: "flex",
          flexWrap: "wrap",
          gap: 24,
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: 170,
            height: 200,
            borderRadius: 16,
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ClubBadge
            name={name}
            shortCode={`#${shirtNumber}`}
            logo={profile?.player?.logo}
            color="var(--lime)"
            size={112}
          />
        </div>

        <div style={{ flex: "1 1 280px" }}>
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: 64,
              lineHeight: 0.9,
              color: "var(--lime)",
            }}
          >
            {shirtNumber}
          </span>
          <h1 className="tl-h1">{name.toUpperCase()}</h1>
          <p style={{ color: "var(--text-muted)", margin: "8px 0 18px" }}>
            {position} ·{" "}
            <Link href={`/teams/${teamSlug}`}>{teamName}</Link>
            {profile?.player?.age ? ` · Age ${profile.player.age}` : ""}
            {profile?.player?.foot ? ` · ${profile.player.foot}` : ""}
          </p>
          <FollowButton
            entityType="player"
            entitySlug={slug}
            entityName={name}
            entityMeta={`${position} · ${teamName}`}
          />
        </div>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        {statCards.map((s) => (
          <div key={s.k} className="tl-card" style={{ padding: 18 }}>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 40 }}>
              {s.v}
            </div>
            <span style={{ color: "var(--text-muted)" }}>{s.k}</span>
          </div>
        ))}
      </div>

      <section className="tl-card tl-card-pad">
        <h2 className="tl-h2" style={{ fontSize: 24, marginBottom: 12 }}>RECENT MATCHES</h2>
        <div className="tl-table-wrap" tabIndex={0} role="region" aria-label="Player recent matches">
          <table className="tl-table">
            <thead>
              <tr>
                <th>Match</th>
                <th>Competition</th>
                <th>Result</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {recentMatches.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.homeName} v {m.awayName}
                  </td>
                  <td style={{ color: "var(--text-muted)" }}>{m.competitionName}</td>
                  <td style={{ fontWeight: 700 }}>
                    {m.homeScore ?? "-"}–{m.awayScore ?? "-"}
                  </td>
                  <td>
                    <Link href={`/watch/${m.id}`}>Watch moments</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
