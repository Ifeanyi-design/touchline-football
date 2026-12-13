"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="tl-main tl-main-narrow">
      <div className="tl-card" style={{ padding: 36, display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start", borderColor: "var(--coral)" }}>
        <span style={{ color: "var(--coral)", fontWeight: 800, fontSize: 13 }}>TEMPORARY ISSUE</span>
        <h1 className="tl-h1">SOMETHING WENT WRONG</h1>
        <p style={{ margin: 0, color: "var(--text-muted)" }}>
          This view could not load right now. Try refreshing or head back to live scores.
        </p>
        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <button type="button" onClick={reset} className="tl-btn tl-btn-primary">
            Try again
          </button>
          <Link href="/" className="tl-btn tl-btn-secondary">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
