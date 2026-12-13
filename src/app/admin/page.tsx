"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { AdminGate } from "@/components/AdminShell";
import { useApp } from "@/components/AppProvider";

interface OverviewData {
  range: string;
  kpis: Array<{ value: string; label: string; tone: string }>;
  streams: Array<{
    id: string;
    homeName: string;
    awayName: string;
    streamHealth: string;
    viewersCount: number;
    bitrateMbps: string;
    rightsCleared: boolean;
  }>;
  attention: Array<{
    id: number;
    kind: string;
    targetLabel: string;
    reason: string;
    status: string;
  }>;
}

export default function AdminOverviewPage() {
  const { user, showToast } = useApp();
  const [range, setRange] = useState<"today" | "7d">("today");
  const [data, setData] = useState<OverviewData | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    (async () => {
      const res = await fetch(`/api/admin/overview?range=${range}`);
      if (res.ok && active) {
        setData(await res.json());
      }
    })();
    return () => {
      active = false;
    };
  }, [user, range]);

  async function reloadOverview(r: "today" | "7d") {
    const res = await fetch(`/api/admin/overview?range=${r}`);
    if (res.ok) setData(await res.json());
  }

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        showToast(
          `Synced ${json.summary.matchesSynced} matches & ${json.summary.teamsSynced} clubs from SportScore`
        );
        await reloadOverview(range);
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
    <AdminGate>
      <div className="tl-section-head">
        <h1 className="tl-h1">OVERVIEW</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={syncing}
            className="tl-btn tl-btn-secondary"
            style={{ minHeight: 42 }}
            onClick={handleSyncNow}
          >
            <RefreshCw size={16} />
            {syncing ? "Syncing API…" : "Sync SportScore Now"}
          </button>
          {(["today", "7d"] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={range === r ? "tl-btn tl-btn-primary" : "tl-btn tl-btn-ghost"}
              style={{ minHeight: 42 }}
              onClick={() => setRange(r)}
            >
              {r === "today" ? "Today" : "7 days"}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
        {(data?.kpis ?? []).map((k) => (
          <div key={k.label} className="tl-card" style={{ padding: 18 }}>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: 40,
                color: k.tone === "gold" ? "var(--gold)" : "var(--lime)",
              }}
            >
              {k.value}
            </div>
            <span style={{ color: "var(--text-muted)" }}>{k.label}</span>
          </div>
        ))}
      </div>

      <section className="tl-card tl-card-pad">
        <h2 className="tl-h2" style={{ fontSize: 24, marginBottom: 10 }}>LIVE STREAMS</h2>
        <div className="tl-table-wrap" tabIndex={0} role="region" aria-label="Live stream health">
          <table className="tl-table">
            <thead>
              <tr>
                <th>Match</th>
                <th>Health</th>
                <th>Viewers</th>
                <th>Bitrate</th>
                <th>Rights</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(data?.streams ?? []).map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.homeName} v {s.awayName}
                  </td>
                  <td style={{ color: s.streamHealth === "Good" ? "var(--lime)" : "var(--gold)", fontWeight: 700 }}>
                    {s.streamHealth}
                  </td>
                  <td>{((s.viewersCount || 2400) / 1000).toFixed(1)}k</td>
                  <td>{s.bitrateMbps}</td>
                  <td>{s.rightsCleared ? "Cleared" : "Missing proof"}</td>
                  <td>
                    <Link href="/admin/matches">Manage</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 className="tl-h2" style={{ fontSize: 24 }}>NEEDS ATTENTION</h2>
        {(data?.attention ?? []).map((a) => (
          <p key={a.id} style={{ margin: 0 }}>
            <Link href="/admin/users" style={{ fontWeight: 700 }}>
              {a.kind.replace("_", " ")} ({a.status})
            </Link>{" "}
            · {a.targetLabel} — {a.reason}
          </p>
        ))}
      </section>
    </AdminGate>
  );
}
