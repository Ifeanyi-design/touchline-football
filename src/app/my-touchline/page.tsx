import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { Play } from "lucide-react";
import { db } from "@/db";
import { articles, follows, libraryItems, matches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ClubBadge } from "@/components/ClubBadge";

export const dynamic = "force-dynamic";

export default async function MyTouchlinePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <main className="tl-main tl-main-narrow">
        <div className="tl-card" style={{ padding: 36, display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start" }}>
          <h1 className="tl-h1">MY TOUCHLINE</h1>
          <p style={{ margin: 0, color: "var(--text-muted)", maxWidth: 560 }}>
            Sign in or create a free Touchline account to unlock your personalised feed, followed clubs, continue watching, and match reminders.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/auth" className="tl-btn tl-btn-primary">
              Create free account
            </Link>
            <Link href="/auth?mode=login" className="tl-btn tl-btn-secondary">
              Log in
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const [userFollows, historyRows, recentArticles] = await Promise.all([
    db.select().from(follows).where(eq(follows.userId, user.id)),
    db
      .select()
      .from(libraryItems)
      .where(eq(libraryItems.userId, user.id))
      .orderBy(desc(libraryItems.createdAt))
      .limit(8),
    db.select().from(articles).orderBy(desc(articles.publishedAt)).limit(4),
  ]);

  const followedTeamSlugs = userFollows
    .filter((f) => f.entityType === "team")
    .map((f) => f.entitySlug);

  const upcomingForYou =
    followedTeamSlugs.length > 0
      ? await db
          .select()
          .from(matches)
          .where(inArray(matches.homeSlug, followedTeamSlugs))
          .limit(6)
      : await db.select().from(matches).where(eq(matches.status, "upcoming")).limit(4);

  const continueWatching = historyRows.filter((i) => i.kind === "history" || i.kind === "saved").slice(0, 3);

  return (
    <main className="tl-main">
      <div className="tl-section-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ color: "var(--lime)", fontWeight: 700, fontSize: 13 }}>
            Personal feed · {user.plan === "premium" ? "Premium" : "Free account"}
          </span>
          <h1 className="tl-h1">GOOD DAY, {user.displayName.toUpperCase()}</h1>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/onboarding" className="tl-btn tl-btn-secondary">
            Edit follows
          </Link>
          <Link href="/library" className="tl-btn tl-btn-secondary">
            Your library
          </Link>
        </div>
      </div>

      {/* Followed chips */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {userFollows.length === 0 ? (
          <Link href="/onboarding" className="tl-btn tl-btn-primary">
            Pick clubs to follow
          </Link>
        ) : (
          userFollows.slice(0, 8).map((f) => {
            const href =
              f.entityType === "team"
                ? `/teams/${f.entitySlug}`
                : f.entityType === "competition"
                ? `/competitions/${f.entitySlug}`
                : f.entityType === "player"
                ? `/players/${f.entitySlug}`
                : "/settings";
            return (
              <Link
                key={f.id}
                href={href}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 48,
                  padding: "0 16px",
                  borderRadius: 24,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  fontWeight: 600,
                }}
              >
                <ClubBadge name={f.entityName} size={28} />
                {f.entityName}
              </Link>
            );
          })
        )}
      </div>

      {/* Continue Watching */}
      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="tl-section-title">
          <span className="tl-bar" />
          <h2 className="tl-h2">CONTINUE WATCHING</h2>
        </div>

        <div className="tl-card-grid">
          {continueWatching.length === 0 ? (
            <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
              Start watching a highlight or replay to pick up where you left off.
            </div>
          ) : (
            continueWatching.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="tl-card tl-card-hover"
                style={{ overflow: "hidden", color: "var(--text)", display: "flex", flexDirection: "column" }}
              >
                <div
                  style={{
                    position: "relative",
                    height: 158,
                    backgroundImage: "linear-gradient(180deg, rgba(11,15,14,0.2), rgba(11,15,14,0.85)), url(/images/live-pitch-action.jpg)",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: "50%",
                      background: "rgba(11,15,14,0.8)",
                      border: "2px solid var(--lime)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Play size={20} fill="#C8F23C" color="#C8F23C" style={{ marginLeft: 2 }} />
                  </span>
                  <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 6, background: "rgba(255,255,255,0.2)" }}>
                    <span style={{ display: "block", height: 6, width: `${item.progressPct || 55}%`, background: "var(--lime)" }} />
                  </span>
                </div>
                <div style={{ padding: 14 }}>
                  <strong style={{ display: "block" }}>{item.title}</strong>
                  <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{item.meta}</span>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* Split: Coming Up For You & News About Your Clubs */}
      <div className="tl-split-grid">
        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 25 }}>COMING UP FOR YOU</h2>
          {upcomingForYou.map((m) => (
            <Link
              key={m.id}
              href={m.status === "live" ? `/watch/${m.id}` : `/match/${m.id}`}
              className="tl-card-hover"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: 12,
                borderRadius: 16,
                background: "var(--surface-2)",
                color: "var(--text)",
              }}
            >
              <span
                style={{
                  minWidth: 74,
                  height: 44,
                  borderRadius: 12,
                  background: "var(--bg)",
                  color: "var(--lime)",
                  fontFamily: "var(--font-display)",
                  fontWeight: 800,
                  fontSize: 18,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {m.status === "live" ? m.liveMinute ?? "LIVE" : m.kickoffAt.toLocaleDateString()}
              </span>
              <strong>
                {m.homeName} v {m.awayName}
              </strong>
            </Link>
          ))}
          <Link href="/fixtures" style={{ fontWeight: 700, paddingTop: 6 }}>
            Full personal calendar
          </Link>
        </section>

        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 25 }}>NEWS ABOUT YOUR CLUBS</h2>
          {recentArticles.slice(0, 3).map((a) => (
            <Link
              key={a.slug}
              href={`/news/${a.slug}`}
              className="tl-card-hover"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: 12,
                borderRadius: 16,
                background: "var(--surface-2)",
                color: "var(--text)",
              }}
            >
              <span
                style={{
                  flex: "0 0 68px",
                  height: 48,
                  borderRadius: 10,
                  backgroundImage: `url(${a.image})`,
                  backgroundSize: "cover",
                }}
              />
              <strong style={{ fontSize: 14 }}>{a.title}</strong>
            </Link>
          ))}
          <Link href="/news" style={{ fontWeight: 700, paddingTop: 6 }}>
            All news
          </Link>
        </section>
      </div>
    </main>
  );
}
