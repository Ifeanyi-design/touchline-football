import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches } from "@/db/schema";
import { ClubBadge } from "@/components/ClubBadge";
import { MAJOR_COMPETITIONS } from "@/lib/football-api/sportscore";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Competitions — Touchline",
  description: "League tables, knockout brackets, top scorers and fixtures across every competition on Touchline.",
};

const CATEGORY_ORDER = [
  "Domestic League",
  "Continental Cup",
  "International",
  "Women & Youth",
  "Lower & Cup",
];

export default async function CompetitionsPage() {
  const [comps, liveRows] = await Promise.all([
    db.select().from(competitions).orderBy(asc(competitions.name)),
    db.select({ slug: matches.competitionSlug }).from(matches).where(eq(matches.status, "live")),
  ]);

  const liveMap = new Map<string, number>();
  for (const row of liveRows) {
    liveMap.set(row.slug, (liveMap.get(row.slug) ?? 0) + 1);
  }

  const bySlug = new Map(comps.map((comp) => [comp.slug, comp]));
  const featured = MAJOR_COMPETITIONS.map((major) => bySlug.get(major.slug)).filter(
    (comp): comp is NonNullable<typeof comp> => Boolean(comp)
  );
  const featuredSlugs = new Set(featured.map((comp) => comp.slug));

  // The old list was one flat alphabetical grid, so "Aruba Division Di Honor"
  // appeared above the Bundesliga. Competitions are now grouped by type, with
  // the eight tracked leagues pinned to the top in a deliberate order.
  const rest = comps.filter((comp) => !featuredSlugs.has(comp.slug));
  const groups = new Map<string, typeof rest>();
  for (const comp of rest) {
    const category = CATEGORY_ORDER.includes(comp.category) ? comp.category : "Lower & Cup";
    const bucket = groups.get(category);
    if (bucket) bucket.push(comp);
    else groups.set(category, [comp]);
  }

  const orderedGroups = CATEGORY_ORDER.filter((category) => (groups.get(category)?.length ?? 0) > 0).map(
    (category) => ({
      category,
      items: (groups.get(category) ?? []).sort((a, b) => {
        const liveDelta = (liveMap.get(b.slug) ?? 0) - (liveMap.get(a.slug) ?? 0);
        if (liveDelta !== 0) return liveDelta;
        return a.name.localeCompare(b.name);
      }),
    })
  );

  return (
    <main className="tl-main">
      <header className="tl-page-head">
        <div>
          <h1 className="tl-h1">COMPETITIONS</h1>
          <p className="tl-page-sub">
            Standings, brackets, top scorers and fixtures across {comps.length} competitions.
          </p>
        </div>
      </header>

      <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="tl-section-head">
          <div className="tl-section-title">
            <span className="tl-bar" aria-hidden="true" />
            <h2 className="tl-h2">TRACKED</h2>
          </div>
          <span style={{ color: "var(--text-subtle)", fontSize: 14 }}>Full tables and brackets</span>
        </div>
        <div className="tl-card-grid">
          {featured.map((comp) => (
            <CompetitionCard key={comp.slug} comp={comp} liveCount={liveMap.get(comp.slug) ?? 0} />
          ))}
        </div>
      </section>

      {orderedGroups.map((group) => (
        <section key={group.category} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="tl-section-head">
            <div className="tl-section-title">
              <span className="tl-bar tl-bar-sky" aria-hidden="true" />
              <h2 className="tl-h2">{group.category.toUpperCase()}</h2>
            </div>
            <span style={{ color: "var(--text-subtle)", fontSize: 14 }}>
              {group.items.length} {group.items.length === 1 ? "competition" : "competitions"}
            </span>
          </div>
          <div className="tl-card-grid">
            {group.items.map((comp) => (
              <CompetitionCard key={comp.slug} comp={comp} liveCount={liveMap.get(comp.slug) ?? 0} compact />
            ))}
          </div>
        </section>
      ))}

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

function CompetitionCard({
  comp,
  liveCount,
  compact = false,
}: {
  comp: {
    slug: string;
    name: string;
    shortCode: string;
    logo: string;
    country: string;
    accentColor: string;
    metaText: string;
    category: string;
  };
  liveCount: number;
  compact?: boolean;
}) {
  return (
    <Link
      key={comp.slug}
      href={`/competitions/${comp.slug}`}
      className="tl-card tl-card-hover"
      style={{ padding: compact ? 16 : 20, color: "var(--text)", display: "flex", flexDirection: "column", gap: 12 }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <ClubBadge
          name={comp.name}
          shortCode={comp.shortCode}
          logo={comp.logo}
          color={comp.accentColor}
          size={compact ? 42 : 50}
        />
        {liveCount > 0 ? (
          <span className="tl-pill tl-pill-live">{liveCount} live</span>
        ) : (
          <span className="tl-pill tl-pill-free">{comp.country}</span>
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <strong
          style={{
            fontFamily: "var(--font-display)",
            fontSize: compact ? 22 : 26,
            display: "block",
            lineHeight: 1.1,
          }}
        >
          {comp.name}
        </strong>
        <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
          {comp.metaText || comp.category}
        </span>
      </div>
    </Link>
  );
}
