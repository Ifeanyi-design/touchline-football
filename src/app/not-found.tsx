import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="tl-main tl-main-narrow">
      <div className="tl-card" style={{ padding: 36, display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
        <span style={{ color: "var(--lime)", fontWeight: 800, fontSize: 13 }}>404 · NOT FOUND</span>
        <h1 className="tl-h1">WE COULD NOT FIND THAT PAGE</h1>
        <p style={{ margin: 0, color: "var(--text-muted)" }}>
          The match link may have moved or the club slug is unavailable.
        </p>
        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <Link href="/" className="tl-btn tl-btn-primary">
            Back to Home
          </Link>
          <Link href="/live" className="tl-btn tl-btn-secondary">
            Watch live now
          </Link>
        </div>
      </div>
    </main>
  );
}
