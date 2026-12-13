"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search as SearchIcon } from "lucide-react";
import { ClubBadge } from "@/components/ClubBadge";

interface SearchResult {
  query: string;
  teams: Array<{ slug: string; name: string; shortCode: string; logo: string; primaryColor: string; country: string }>;
  matches: Array<{ id: string; homeName: string; awayName: string; competitionName: string; status: string }>;
  competitions: Array<{ slug: string; name: string; country: string; shortCode: string; logo: string; accentColor: string }>;
  videos: Array<{ slug: string; title: string; duration: string; category: string }>;
  articles: Array<{ slug: string; title: string; tag: string; readTime: string }>;
}

export default function SearchPage() {
  const [query, setQuery] = useState("arsenal");
  const [data, setData] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (res.ok && active) {
          setData(await res.json());
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const empty =
    data &&
    data.teams.length === 0 &&
    data.matches.length === 0 &&
    data.competitions.length === 0 &&
    data.videos.length === 0 &&
    data.articles.length === 0;

  return (
    <main className="tl-main tl-main-narrow">
      <h1 className="tl-h1">SEARCH</h1>

      <label className="tl-label" style={{ gap: 8 }}>
        <span>Clubs, matches, competitions, videos and news</span>
        <div style={{ position: "relative" }}>
          <SearchIcon
            size={20}
            color="#B9C5BF"
            aria-hidden="true"
            style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            type="search"
            className="tl-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Arsenal, Real Madrid, Champions League..."
            style={{
              minHeight: 56,
              paddingLeft: 46,
              fontSize: 18,
              border: "2px solid var(--lime)",
            }}
          />
        </div>
      </label>

      {loading && <span style={{ color: "var(--text-muted)" }}>Searching…</span>}

      {empty && (
        <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <strong>No results for &ldquo;{query}&rdquo;</strong>
          <span style={{ color: "var(--text-muted)" }}>
            Check the spelling or try a club or league name.
          </span>
          <div>
            <button type="button" className="tl-btn tl-btn-secondary" onClick={() => setQuery("")}>
              Clear search
            </button>
          </div>
        </div>
      )}

      {data && data.teams.length > 0 && (
        <section className="tl-card" style={{ padding: "10px 20px" }}>
          <h2 className="tl-h2" style={{ fontSize: 22, padding: "10px 0" }}>Clubs</h2>
          {data.teams.map((t) => (
            <Link
              key={t.slug}
              href={`/teams/${t.slug}`}
              style={{
                display: "flex",
                gap: 14,
                alignItems: "center",
                minHeight: 58,
                borderTop: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              <ClubBadge name={t.name} shortCode={t.shortCode} logo={t.logo} color={t.primaryColor} size={36} />
              <span style={{ display: "flex", flexDirection: "column" }}>
                <strong>{t.name}</strong>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{t.country}</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      {data && data.matches.length > 0 && (
        <section className="tl-card" style={{ padding: "10px 20px" }}>
          <h2 className="tl-h2" style={{ fontSize: 22, padding: "10px 0" }}>Matches</h2>
          {data.matches.map((m) => (
            <Link
              key={m.id}
              href={m.status === "upcoming" ? `/match/${m.id}` : `/watch/${m.id}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 14,
                minHeight: 56,
                borderTop: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              <span>
                <strong>{m.homeName} v {m.awayName}</strong>
                <br />
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{m.competitionName}</span>
              </span>
              <span className={m.status === "live" ? "tl-pill tl-pill-live" : "tl-pill tl-pill-free"}>
                {m.status.toUpperCase()}
              </span>
            </Link>
          ))}
        </section>
      )}

      {data && data.competitions.length > 0 && (
        <section className="tl-card" style={{ padding: "10px 20px" }}>
          <h2 className="tl-h2" style={{ fontSize: 22, padding: "10px 0" }}>Competitions</h2>
          {data.competitions.map((c) => (
            <Link
              key={c.slug}
              href={`/competitions/${c.slug}`}
              style={{
                display: "flex",
                gap: 14,
                alignItems: "center",
                minHeight: 56,
                borderTop: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              <ClubBadge name={c.name} shortCode={c.shortCode} logo={c.logo} color={c.accentColor} size={32} />
              <span>
                <strong>{c.name}</strong>
                <br />
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{c.country}</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      {data && (data.videos.length > 0 || data.articles.length > 0) && (
        <section className="tl-card" style={{ padding: "10px 20px" }}>
          <h2 className="tl-h2" style={{ fontSize: 22, padding: "10px 0" }}>Videos and news</h2>
          {data.videos.map((v) => (
            <Link
              key={v.slug}
              href={`/replay/${v.slug}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                minHeight: 54,
                borderTop: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              <strong>{v.title}</strong>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{v.category} · {v.duration}</span>
            </Link>
          ))}
          {data.articles.map((a) => (
            <Link
              key={a.slug}
              href={`/news/${a.slug}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                minHeight: 54,
                borderTop: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              <strong>{a.title}</strong>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{a.tag}</span>
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}
