"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Home,
  MoreHorizontal,
  PlaySquare,
  Radio,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppProvider";

const DESKTOP_LINKS = [
  { href: "/", label: "Home" },
  { href: "/live", label: "Live", liveDot: true },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/competitions", label: "Competitions" },
  { href: "/videos", label: "Highlights" },
  { href: "/news", label: "News" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, unreadNotifications } = useApp();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <header className="tl-header">
        <div className="tl-header-inner">
          <Link href="/" aria-label="Touchline home" className="tl-brand">
            <span className="tl-brand-mark" aria-hidden="true">
              <svg
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4zM12 3v5M20.5 9.5L15.5 10.5M17.5 19l-3.3-4.5M6.5 19l3.3-4.5M3.5 9.5l5 1" />
              </svg>
            </span>
            <span className="tl-brand-word">
              TOUCH<span style={{ color: "var(--lime)" }}>LINE</span>
            </span>
          </Link>

          <nav aria-label="Main" className="tl-nav">
            {DESKTOP_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="tl-nav-link"
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.label}
                {item.liveDot && (
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "var(--coral)",
                    }}
                  />
                )}
              </Link>
            ))}
            {user && (
              <Link
                href="/my-touchline"
                className="tl-nav-link"
                aria-current={isActive("/my-touchline") ? "page" : undefined}
              >
                My Touchline
              </Link>
            )}
            {user?.role === "admin" && (
              <Link
                href="/admin"
                className="tl-nav-link"
                aria-current={isActive("/admin") ? "page" : undefined}
                style={{ color: "var(--gold)" }}
              >
                <ShieldCheck size={16} aria-hidden="true" />
                Staff
              </Link>
            )}
          </nav>

          <div className="tl-header-actions" style={{ marginLeft: "auto" }}>
            <Link href="/search" aria-label="Search" className="tl-icon-btn">
              <Search size={18} aria-hidden="true" />
            </Link>

            {!user ? (
              <>
                <Link
                  href="/auth?mode=login"
                  className="tl-hide-mobile"
                  style={{
                    color: "var(--text)",
                    fontWeight: 600,
                    padding: "0 10px",
                    minHeight: 42,
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  Log in
                </Link>
                <Link href="/auth" className="tl-btn tl-btn-primary" style={{ minHeight: 42, padding: "0 18px" }}>
                  Create free account
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/library"
                  aria-label={`Notifications, ${unreadNotifications} unread`}
                  className="tl-icon-btn"
                  style={{ color: "var(--lime)" }}
                >
                  <Bell size={18} aria-hidden="true" />
                  {unreadNotifications > 0 && <span className="tl-notif-badge" />}
                </Link>
                <Link
                  href="/settings"
                  aria-label={`${user.displayName} settings`}
                  className="tl-avatar-link"
                >
                  {user.initials}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Phone floating glass bottom navigation matching Mobile.dc.html */}
      <nav aria-label="Mobile main" className="tl-mobile-nav">
        <Link
          href="/"
          className="tl-mobile-tab"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <span className="tl-mobile-pill">
            <Home size={19} aria-hidden="true" />
          </span>
          <span>Home</span>
        </Link>
        <Link
          href="/live"
          className="tl-mobile-tab"
          aria-current={pathname.startsWith("/live") ? "page" : undefined}
        >
          <span className="tl-mobile-pill">
            <Radio size={19} aria-hidden="true" />
          </span>
          <span>Live</span>
          <span
            style={{
              position: "absolute",
              top: 4,
              left: "calc(50% + 9px)",
              width: 9,
              height: 9,
              borderRadius: "50%",
              background: "var(--coral)",
              border: "2px solid #171F1C",
            }}
          />
        </Link>
        <Link
          href="/fixtures"
          className="tl-mobile-tab"
          aria-current={pathname.startsWith("/fixtures") ? "page" : undefined}
        >
          <span className="tl-mobile-pill">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <span>Fixtures</span>
        </Link>
        <Link
          href="/videos"
          className="tl-mobile-tab"
          aria-current={pathname.startsWith("/videos") ? "page" : undefined}
        >
          <span className="tl-mobile-pill">
            <PlaySquare size={19} aria-hidden="true" />
          </span>
          <span>Videos</span>
        </Link>
        <Link
          href={user ? "/my-touchline" : "/competitions"}
          className="tl-mobile-tab"
          aria-current={
            pathname.startsWith("/competitions") || pathname.startsWith("/my-touchline")
              ? "page"
              : undefined
          }
        >
          <span className="tl-mobile-pill">
            <MoreHorizontal size={20} aria-hidden="true" />
          </span>
          <span>More</span>
        </Link>
      </nav>
    </>
  );
}
