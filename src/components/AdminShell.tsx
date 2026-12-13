"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";

export function AdminSidebar() {
  const pathname = usePathname();
  const links = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/matches", label: "Matches and streams" },
    { href: "/admin/users", label: "Users and reports" },
  ];

  return (
    <aside
      className="tl-card"
      style={{
        flex: "0 0 230px",
        padding: "22px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
        alignSelf: "start",
      }}
    >
      <strong style={{ fontFamily: "var(--font-display)", fontSize: 24, marginBottom: 10 }}>
        TOUCHLINE <span style={{ color: "var(--gold)" }}>STAFF</span>
      </strong>
      {links.map((l) => {
        const active = pathname === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            style={{
              display: "flex",
              alignItems: "center",
              minHeight: 44,
              padding: "0 12px",
              borderRadius: 10,
              background: active ? "var(--lime)" : "transparent",
              color: active ? "#0B0F0E" : "var(--text)",
              fontWeight: active ? 800 : 600,
            }}
          >
            {l.label}
          </Link>
        );
      })}
      <Link
        href="/"
        style={{
          marginTop: 18,
          display: "flex",
          alignItems: "center",
          minHeight: 42,
          padding: "0 12px",
          color: "var(--text-muted)",
        }}
      >
        ← View public site
      </Link>
    </aside>
  );
}

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user } = useApp();

  if (!user || user.role !== "admin") {
    return (
      <main className="tl-main tl-main-narrow">
        <div className="tl-card" style={{ padding: 36, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
          <span style={{ color: "var(--gold)", fontWeight: 800, fontSize: 13 }}>STAFF ONLY</span>
          <h1 className="tl-h1">SIGN IN AS TOUCHLINE STAFF</h1>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            This operations console manages live streams, broadcast rights, SportScore syncs, user moderation, and takedowns. Use the Staff Admin demo account on the login page.
          </p>
          <Link href="/auth?mode=login" className="tl-btn tl-btn-primary">
            Go to Staff Login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="tl-main" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start" }}>
      <AdminSidebar />
      <div style={{ flex: "999 1 620px", minWidth: 0, display: "flex", flexDirection: "column", gap: 22 }}>
        {children}
      </div>
    </main>
  );
}
