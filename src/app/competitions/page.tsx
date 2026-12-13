import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches } from "@/db/schema";
import { ClubBadge } from "@/components/ClubBadge";

export const dynamic = "force-dynamic";

export default async function CompetitionsPage() {
  const [comps, liveRows] = await Promise.all([
    db.select().from(competitions).orderBy(asc(competitions.name)),
    db.select().from(matches).where(eq(matches.status, "live")),
  ]);

  const liveMap = new Map<string, number>();
  for (const m of liveRows) {
    liveMap.set(m.competitionSlug, (liveMap.get(m.competitionSlug) ?? 0) + 1);
  }

  return (
    <main className="tl-main">
      <div className="tl-section-head">
        <div>
          <h1 className="tl-h1">COMPETITIONS</h1>
          <p style={{ margin: "6px 0 0", color: "var(--text-muted)" }}>
            Live standings, knockout brackets, top scorers and match replays across {comps.length} competitions.
          </p>
        </div>
      </div>

      <div className="tl-card-grid">
        {comps.map((c) => {
          const liveCount = liveMap.get(c.slug) ?? 0;
          return (
            <Link
              key={c.slug}
              href={`/competitions/${c.slug}`}
              className="tl-card tl-card-hover"
              style={{
                padding: 20,
                color: "var(--text)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <ClubBadge
                  name={c.name}
                  shortCode={c.shortCode}
                  logo={c.logo}
                  color={c.accentColor}
                  size={50}
                />
                {liveCount > 0 ? (
                  <span className="tl-pill tl-pill-live">{liveCount} live now</span>
                ) : (
                  <span className="tl-pill tl-pill-free">{c.country}</span>
                )}
              </div>
              <div>
                <strong style={{ fontFamily: "var(--font-display)", fontSize: 26, display: "block" }}>
                  {c.name}
                </strong>
                <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
                  {c.metaText || c.category}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <section
        className="tl-card"
        style={{
          padding: 26,
          display: "flex",
          flexWrap: "wrap",
          gap: 18,
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: 28, display: "block" }}>
            RUN A LEAGUE OR CLUB?
          </strong>
          <span style={{ color: "var(--text-muted)" }}>
            Apply to stream your matches on Touchline with verified broadcast rights.
          </span>
        </div>
        <Link href="/legal?tab=Apply%20to%20broadcast" className="tl-btn tl-btn-primary">
          Apply to broadcast
        </Link>
      </section>
    </main>
  );
}
