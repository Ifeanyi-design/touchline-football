import Link from "next/link";
import { desc } from "drizzle-orm";
import { Play } from "lucide-react";
import { db } from "@/db";
import { videos } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function VideosPage() {
  const allVideos = await db
    .select()
    .from(videos)
    .orderBy(desc(videos.createdAt));

  const sections = [
    {
      title: "HIGHLIGHTS",
      color: "var(--lime)",
      items: allVideos.filter((v) => v.category === "Highlights"),
    },
    {
      title: "FULL REPLAYS",
      color: "var(--sky)",
      items: allVideos.filter((v) => v.category === "Full match"),
    },
    {
      title: "SHOWS AND STORIES",
      color: "var(--gold)",
      items: allVideos.filter(
        (v) => v.category === "Show" || v.category === "Documentary"
      ),
    },
  ];

  return (
    <main className="tl-main">
      <div>
        <h1 className="tl-h1">HIGHLIGHTS AND REPLAYS</h1>
        <p style={{ margin: "6px 0 0", color: "var(--text-muted)" }}>
          Matchday highlights, condensed 25-minute cuts, full replays, and original Touchline documentaries.
        </p>
      </div>

      {sections.map(
        (sec) =>
          sec.items.length > 0 && (
            <section key={sec.title} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="tl-section-title">
                <span className="tl-bar" style={{ background: sec.color }} />
                <h2 className="tl-h2">{sec.title}</h2>
              </div>

              <div className="tl-card-grid">
                {sec.items.map((v) => (
                  <Link
                    key={v.slug}
                    href={`/replay/${v.slug}`}
                    className="tl-card tl-card-hover"
                    style={{ overflow: "hidden", color: "var(--text)" }}
                  >
                    <div
                      style={{
                        position: "relative",
                        height: 174,
                        backgroundImage: `linear-gradient(180deg, rgba(11,15,14,0.12), rgba(11,15,14,0.75)), url(${v.thumbnail})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <span
                        style={{
                          width: 54,
                          height: 54,
                          borderRadius: "50%",
                          background: "rgba(11,15,14,0.8)",
                          border: "2px solid var(--lime)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Play size={22} fill="#C8F23C" color="#C8F23C" style={{ marginLeft: 2 }} />
                      </span>
                      <span
                        style={{
                          position: "absolute",
                          right: 10,
                          bottom: 10,
                          background: "rgba(11,15,14,0.88)",
                          padding: "3px 8px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {v.duration}
                      </span>
                    </div>
                    <div style={{ padding: 16 }}>
                      <strong style={{ display: "block", fontSize: 17 }}>{v.title}</strong>
                      <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
                        {v.metaText}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )
      )}
    </main>
  );
}
