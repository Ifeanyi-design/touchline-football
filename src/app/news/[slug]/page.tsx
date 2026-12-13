import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articleComments, articles, matches } from "@/db/schema";
import { ArticleClient } from "@/components/ArticleClient";

export const dynamic = "force-dynamic";

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [[article], comments] = await Promise.all([
    db.select().from(articles).where(eq(articles.slug, slug)).limit(1),
    db
      .select()
      .from(articleComments)
      .where(eq(articleComments.articleSlug, slug))
      .orderBy(desc(articleComments.createdAt)),
  ]);

  if (!article) notFound();

  const linkedMatch = article.matchId
    ? (
        await db
          .select()
          .from(matches)
          .where(eq(matches.id, article.matchId))
          .limit(1)
      )[0]
    : null;

  return (
    <article className="tl-main tl-main-article" style={{ fontSize: 18, lineHeight: 1.65 }}>
      <Link href="/news" style={{ fontWeight: 600, fontSize: 15 }}>
        ← Back to news
      </Link>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span style={{ color: "var(--lime)", fontWeight: 800, fontSize: 13 }}>
          {article.tag}
        </span>
        <h1 className="tl-h1">{article.title.toUpperCase()}</h1>
        <span style={{ color: "var(--text-muted)", fontSize: 15 }}>
          By {article.author} · {new Date(article.publishedAt).toDateString()} · {article.readTime}
        </span>
      </div>

      <div
        style={{
          height: 360,
          borderRadius: 20,
          backgroundImage: `url(${article.image})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          border: "1px solid var(--border)",
        }}
      />

      {article.bodyJson.paragraphs.map((p, i) => (
        <p key={i} style={{ margin: 0 }}>
          {p}
        </p>
      ))}

      {linkedMatch && (
        <Link
          href={linkedMatch.status === "upcoming" ? `/match/${linkedMatch.id}` : `/watch/${linkedMatch.id}`}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: 18,
            borderRadius: 16,
            border: "1px solid var(--coral)",
            background: "var(--surface)",
            color: "var(--text)",
          }}
        >
          <strong>
            {linkedMatch.status === "live" ? `LIVE ${linkedMatch.liveMinute ?? ""}` : "MATCH"} ·{" "}
            {linkedMatch.homeName} {linkedMatch.homeScore ?? ""}–{linkedMatch.awayScore ?? ""}{" "}
            {linkedMatch.awayName}
          </strong>
          <span style={{ color: "var(--lime)", fontWeight: 800 }}>
            {linkedMatch.status === "upcoming" ? "Preview" : "Watch"}
          </span>
        </Link>
      )}

      <h2 className="tl-h2" style={{ fontSize: 30 }}>
        {article.bodyJson.subheading}
      </h2>

      {article.bodyJson.subParagraphs.map((p, i) => (
        <p key={i} style={{ margin: 0 }}>
          {p}
        </p>
      ))}

      <ArticleClient
        slug={article.slug}
        title={article.title}
        tag={article.tag}
        initialComments={comments}
      />
    </article>
  );
}
