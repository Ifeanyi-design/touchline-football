"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppProvider";

interface LibraryRow {
  id: number;
  kind: string;
  title: string;
  meta: string;
  href: string;
}

interface NotificationRow {
  id: number;
  title: string;
  meta: string;
  href: string;
  cta: string;
  isRead: boolean;
}

const TABS = ["Notifications", "Saved", "History", "Reminders", "Following"] as const;

export default function LibraryPage() {
  const { user, follows, toggleFollow, refreshCounts, showToast } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Notifications");
  const [items, setItems] = useState<LibraryRow[]>([]);
  const [notifs, setNotifs] = useState<NotificationRow[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<number | null>(null);
  const loading = Boolean(user) && loadedUserId !== user?.id;

  async function load() {
    if (!user) return;
    const res = await fetch("/api/library");
    if (res.ok) {
      const json = await res.json();
      setItems(json.items ?? []);
      setNotifs(json.notifications ?? []);
      setLoadedUserId(user.id);
    }
  }

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/library");
        if (res.ok && active) {
          const json = await res.json();
          setItems(json.items ?? []);
          setNotifs(json.notifications ?? []);
        }
      } finally {
        if (active) setLoadedUserId(user.id);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return (
      <main className="tl-main tl-main-narrow">
        <div className="tl-card" style={{ padding: 36, display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
          <h1 className="tl-h1">YOUR LIBRARY</h1>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Create a free account to keep notifications, saved highlights, watch history, clips and kick-off reminders across devices.
          </p>
          <Link href="/auth" className="tl-btn tl-btn-primary">
            Create free account
          </Link>
        </div>
      </main>
    );
  }

  async function handleAction() {
    if (tab === "Notifications") {
      await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read" }),
      });
      await load();
      await refreshCounts();
      showToast("All notifications marked as read");
    } else if (tab === "History") {
      await fetch("/api/library?kind=history", { method: "DELETE" });
      await load();
      showToast("Watch history cleared");
    }
  }

  async function removeItem(id: number) {
    await fetch(`/api/library?id=${id}`, { method: "DELETE" });
    await load();
    showToast("Removed from library");
  }

  const savedRows = items.filter((i) => i.kind === "saved" || i.kind === "clip");
  const historyRows = items.filter((i) => i.kind === "history");
  const reminderRows = items.filter((i) => i.kind === "reminder");
  const unreadCount = notifs.filter((n) => !n.isRead).length;

  return (
    <main className="tl-main tl-main-narrow">
      <h1 className="tl-h1">YOUR LIBRARY</h1>

      <div className="tl-tablist" role="tablist" aria-label="Library sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="tl-tab"
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="tl-section-head">
        <span style={{ color: "var(--text-muted)" }}>
          {tab === "Notifications" && `${unreadCount} unread`}
          {tab === "Saved" && `${savedRows.length} saved items & clips`}
          {tab === "History" && `${historyRows.length} recently watched`}
          {tab === "Reminders" && `${reminderRows.length} match reminders`}
          {tab === "Following" && `${follows.length} follows`}
        </span>
        {(tab === "Notifications" || tab === "History") && (
          <button type="button" className="tl-btn tl-btn-ghost" onClick={handleAction}>
            {tab === "Notifications" ? "Mark all as read" : "Clear history"}
          </button>
        )}
      </div>

      {loading ? (
        <span style={{ color: "var(--text-muted)" }}>Loading…</span>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {tab === "Notifications" &&
            (notifs.length === 0 ? (
              <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
                No notifications yet.
              </div>
            ) : (
              notifs.map((n) => (
                <div
                  key={n.id}
                  className="tl-card"
                  style={{ display: "flex", gap: 14, alignItems: "center", padding: 14 }}
                >
                  <span
                    style={{
                      flex: "0 0 10px",
                      height: 10,
                      borderRadius: "50%",
                      background: n.isRead ? "var(--border)" : "var(--lime)",
                    }}
                  />
                  <span style={{ flex: 1 }}>
                    <strong style={{ display: "block" }}>{n.title}</strong>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{n.meta}</span>
                  </span>
                  <Link href={n.href} className="tl-btn tl-btn-secondary" style={{ minHeight: 38, padding: "0 16px" }}>
                    {n.cta}
                  </Link>
                </div>
              ))
            ))}

          {(tab === "Saved" || tab === "History" || tab === "Reminders") &&
            (() => {
              const list =
                tab === "Saved" ? savedRows : tab === "History" ? historyRows : reminderRows;
              if (list.length === 0) {
                return (
                  <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
                    Nothing here yet. Explore <Link href="/videos">Highlights</Link> or{" "}
                    <Link href="/fixtures">Fixtures</Link>.
                  </div>
                );
              }
              return list.map((r) => (
                <div
                  key={r.id}
                  className="tl-card"
                  style={{ display: "flex", gap: 14, alignItems: "center", padding: 14, flexWrap: "wrap" }}
                >
                  <span style={{ flex: "1 1 240px" }}>
                    <strong style={{ display: "block" }}>{r.title}</strong>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{r.meta}</span>
                  </span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Link href={r.href} className="tl-btn tl-btn-secondary" style={{ minHeight: 38, padding: "0 16px" }}>
                      Open
                    </Link>
                    <button
                      type="button"
                      className="tl-btn tl-btn-ghost"
                      style={{ minHeight: 38, padding: "0 12px" }}
                      onClick={() => removeItem(r.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ));
            })()}

          {tab === "Following" &&
            (follows.length === 0 ? (
              <div className="tl-card tl-card-pad" style={{ color: "var(--text-muted)" }}>
                Not following any clubs yet. <Link href="/onboarding">Pick clubs</Link>
              </div>
            ) : (
              follows.map((f) => (
                <div
                  key={f.id}
                  className="tl-card"
                  style={{ display: "flex", gap: 14, alignItems: "center", padding: 14 }}
                >
                  <span style={{ flex: 1 }}>
                    <strong style={{ display: "block" }}>{f.entityName}</strong>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      {f.entityType} · {f.entityMeta}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="tl-btn tl-btn-ghost"
                    style={{ minHeight: 38, padding: "0 14px" }}
                    onClick={() => toggleFollow(f)}
                  >
                    Unfollow
                  </button>
                </div>
              ))
            ))}
        </div>
      )}
    </main>
  );
}
