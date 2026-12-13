import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { articles } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const rows = await db
    .select()
    .from(articles)
    .orderBy(desc(articles.publishedAt));

  const lead = rows[0];
  const rest = rows.slice(1);

  return (
    <main className="tl-main">
      <h1 className="tl-h1">NEWS</h1>

      {lead && (
        <Link
          href={`/news/${lead.slug}`}
          className="tl-card tl-card-hover"
          style={{
            display: "flex",
            flexWrap: "wrap",
            overflow: "hidden",
            color: "var(--text)",
          }}
        >
          <span
            style={{
              flex: "999 1 520px",
              minHeight: 320,
              backgroundImage: `url(${lead.image})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <span
            style={{
              flex: "1 1 320px",
              padding: 28,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 12,
            }}
          >
            <strong style={{ color: "var(--lime)", fontSize: 13 }}>{lead.tag}</strong>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: "clamp(1.75rem, 3vw, 2.4rem)",
                lineHeight: 1.05,
              }}
            >
              {lead.title}
            </span>
            <p style={{ margin: 0, color: "var(--text-muted)" }}>{lead.summary}</p>
            <span style={{ color: "var(--text-subtle)", fontSize: 14 }}>
              {lead.author} · {lead.readTime}
            </span>
          </span>
        </Link>
      )}

      <div className="tl-card-grid">
        {rest.map((n) => (
          <Link
            key={n.slug}
            href={`/news/${n.slug}`}
            className="tl-card tl-card-hover"
            style={{ overflow: "hidden", color: "var(--text)", display: "flex", flexDirection: "column" }}
          >
            <span
              style={{
                height: 170,
                backgroundImage: `url(${n.image})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            />
            <span style={{ padding: 16, display: "flex", flexDirection: "column", gap: 6 }}>
              <strong style={{ color: "var(--lime)", fontSize: 12 }}>{n.tag}</strong>
              <strong style={{ fontSize: 18, lineHeight: 1.25 }}>{n.title}</strong>
              <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
                {n.author} · {n.readTime}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
