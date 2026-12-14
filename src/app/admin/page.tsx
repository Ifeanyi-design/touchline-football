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
    liveMinute: string | null;
    streamHealth: string | null;
    bitrateMbps: string | null;
    streamEmbedUrl: string | null;
    streamSource: string | null;
    rightsCleared: boolean;
    updatedAt: string;
  }>;
  attention: Array<{
    id: number;
    kind: string;
    targetLabel: string;
    reason: string;
    status: string;
  }>;
  sync: Array<{
    job: string;
    status: string | null;
    lastFinishedAt: string | null;
    durationMs: number | null;
    error: string | null;
  }>;
  integrity: {
    liveWithEmbed: number;
    liveWithoutEmbed: number;
    members: number;
    staff: number;
    suspended: number;
  };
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
        <h2 className="tl-h2" style={{ fontSize: 24, marginBottom: 4 }}>DATA PIPELINE</h2>
        <p style={{ margin: "0 0 12px", color: "var(--text-muted)", fontSize: 14 }}>
          When each sync job last completed. Scores run every minute while matches are in play.
        </p>
        <div className="tl-table-wrap" tabIndex={0} role="region" aria-label="Sync job status">
          <table className="tl-table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Status</th>
                <th>Last finished</th>
                <th>Duration</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {(data?.sync ?? []).map((job) => (
                <tr key={job.job}>
                  <td style={{ textTransform: "capitalize", fontWeight: 600 }}>{job.job}</td>
                  <td style={{ color: job.status === "ok" ? "var(--lime)" : job.status === "error" ? "var(--coral)" : "var(--gold)", fontWeight: 700 }}>
                    {job.status ?? "never run"}
                  </td>
                  <td>{job.lastFinishedAt ? new Date(job.lastFinishedAt).toLocaleString() : "—"}</td>
                  <td>{job.durationMs ? `${(job.durationMs / 1000).toFixed(1)}s` : "—"}</td>
                  <td style={{ color: "var(--text-muted)", maxWidth: 280 }}>{job.error ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tl-card tl-card-pad">
        <h2 className="tl-h2" style={{ fontSize: 24, marginBottom: 10 }}>LIVE MATCHES</h2>
        {(data?.streams ?? []).length === 0 ? (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>No matches are currently in play.</p>
        ) : (
          <div className="tl-table-wrap" tabIndex={0} role="region" aria-label="Live matches">
            <table className="tl-table">
              <thead>
                <tr>
                  <th>Match</th>
                  <th>Minute</th>
                  <th>Video</th>
                  <th>Source</th>
                  <th>Rights</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {(data?.streams ?? []).map((stream) => (
                  <tr key={stream.id}>
                    <td>
                      {stream.homeName} v {stream.awayName}
                    </td>
                    <td>{stream.liveMinute ?? "—"}</td>
                    <td style={{ color: stream.streamEmbedUrl ? "var(--lime)" : "var(--text-muted)" }}>
                      {stream.streamEmbedUrl ? "Attached" : "None"}
                    </td>
                    <td style={{ color: "var(--text-muted)" }}>{stream.streamSource ?? "—"}</td>
                    <td>{stream.rightsCleared ? "Cleared" : "Missing proof"}</td>
                    <td>
                      <Link href="/admin/matches">Manage</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {data?.integrity && (
        <section className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>COVERAGE</h2>
          <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
            {data.integrity.liveWithEmbed} live {data.integrity.liveWithEmbed === 1 ? "match has" : "matches have"} a
            video feed attached, {data.integrity.liveWithoutEmbed} do not.
          </span>
          <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
            {data.integrity.members} members · {data.integrity.staff} staff · {data.integrity.suspended} suspended.
          </span>
        </section>
      )}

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
