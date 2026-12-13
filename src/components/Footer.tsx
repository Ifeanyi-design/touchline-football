import Link from "next/link";

export function Footer() {
  return (
    <footer className="tl-footer">
      <div className="tl-footer-inner">
        <div className="tl-footer-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: 24,
                color: "var(--text)",
              }}
            >
              TOUCH<span style={{ color: "var(--lime)" }}>LINE</span>
            </strong>
            <span>
              Live match streams, real-time scores, league tables and spoiler-free highlights. Watch free, no account needed.
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <strong style={{ color: "var(--text)" }}>Watch</strong>
            <Link href="/live" style={{ color: "#9DABA5" }}>
              Live now
            </Link>
            <Link href="/videos" style={{ color: "#9DABA5" }}>
              Highlights and replays
            </Link>
            <Link href="/multiview" style={{ color: "#9DABA5" }}>
              Multiview
            </Link>
            <Link href="/plans" style={{ color: "#9DABA5" }}>
              Plans
            </Link>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <strong style={{ color: "var(--text)" }}>Explore &amp; Help</strong>
            <Link href="/competitions" style={{ color: "#9DABA5" }}>
              Competitions
            </Link>
            <Link href="/help" style={{ color: "#9DABA5" }}>
              Help centre
            </Link>
            <Link href="/help#report-stream" style={{ color: "#9DABA5" }}>
              Report a stream problem
            </Link>
            <Link href="/admin" style={{ color: "#9DABA5" }}>
              Staff console
            </Link>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <strong style={{ color: "var(--text)" }}>Legal</strong>
            <Link href="/legal?tab=Terms" style={{ color: "#9DABA5" }}>
              Terms
            </Link>
            <Link href="/legal?tab=Privacy" style={{ color: "#9DABA5" }}>
              Privacy and cookies
            </Link>
            <Link href="/legal?tab=Broadcast%20rights%20and%20takedowns" style={{ color: "#9DABA5" }}>
              Broadcast rights and takedowns
            </Link>
            <Link href="/legal?tab=Apply%20to%20broadcast" style={{ color: "#9DABA5" }}>
              Apply to broadcast
            </Link>
          </div>
        </div>

        <div className="tl-footer-bottom">
          <span>
            © {new Date().getFullYear()} Touchline Football. All streams are shown with permission from rights holders.
          </span>
          <a
            href="https://sportscore.com/"
            rel="dofollow"
            title="Live football scores and data by SportScore"
            className="tl-sportscore-badge"
          >
            Powered by SportScore
          </a>
        </div>
      </div>
    </footer>
  );
}
