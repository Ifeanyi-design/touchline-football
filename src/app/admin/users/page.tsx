"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/AdminShell";
import { useApp } from "@/components/AppProvider";

interface AdminUserRow {
  id: number;
  displayName: string;
  email: string;
  role: string;
  plan: string;
  status: string;
}

interface AdminReportRow {
  id: number;
  kind: string;
  reporterName: string;
  targetLabel: string;
  reason: string;
  status: string;
}

export default function AdminUsersPage() {
  const { user, showToast } = useApp();
  const [tab, setTab] = useState<"Users" | "Reports" | "Takedowns">("Takedowns");
  const [search, setSearch] = useState("");
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [reportsList, setReportsList] = useState<AdminReportRow[]>([]);

  async function reloadAll() {
    const [uRes, rRes] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/reports"),
    ]);
    if (uRes.ok) {
      const uj = await uRes.json();
      setUsersList(uj.users ?? []);
    }
    if (rRes.ok) {
      const rj = await rRes.json();
      setReportsList(rj.reports ?? []);
    }
  }

  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    (async () => {
      const [uRes, rRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/reports"),
      ]);
      if (!active) return;
      if (uRes.ok) {
        const uj = await uRes.json();
        if (active) setUsersList(uj.users ?? []);
      }
      if (rRes.ok) {
        const rj = await rRes.json();
        if (active) setReportsList(rj.reports ?? []);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  async function toggleUserStatus(u: AdminUserRow) {
    const next = u.status === "active" ? "muted" : "active";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, status: next }),
    });
    if (res.ok) {
      showToast(`${u.displayName} set to ${next}`);
      await reloadAll();
    }
  }

  async function patchUser(u: AdminUserRow, patch: Record<string, unknown>, label: string) {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, ...patch }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(json.error ?? "Update failed", "coral");
      return;
    }
    showToast(`${u.displayName}: ${label}`);
    await reloadAll();
  }

  async function updateReport(id: number, status: string) {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Report updated to ${status}`);
      await reloadAll();
    }
  }

  const q = search.trim().toLowerCase();
  const filteredUsers = usersList.filter(
    (u) => !q || u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
  );
  const filteredReports = reportsList.filter(
    (r) =>
      r.kind !== "takedown" &&
      (!q ||
        r.targetLabel.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q))
  );
  const filteredTakedowns = reportsList.filter(
    (r) =>
      r.kind === "takedown" &&
      (!q ||
        r.targetLabel.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q))
  );

  return (
    <AdminGate>
      <h1 className="tl-h1">USERS AND REPORTS</h1>

      <div className="tl-tablist" role="tablist" aria-label="Moderation queues">
        {(["Users", "Reports", "Takedowns"] as const).map((t) => (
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

      <label className="tl-label" style={{ maxWidth: 420 }}>
        Search
        <input
          type="search"
          className="tl-input"
          placeholder="Name, email or message"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      <div className="tl-card tl-card-pad">
        <div className="tl-table-wrap" tabIndex={0} role="region" aria-label={tab}>
          {tab === "Users" && (
            <table className="tl-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td>{u.displayName}</td>
                    <td style={{ color: "var(--text-muted)" }}>{u.email}</td>
                    <td style={{ fontWeight: 700, color: u.role === "admin" ? "var(--gold)" : "var(--text-muted)" }}>
                      {u.role}
                    </td>
                    <td style={{ fontWeight: 700, color: u.plan === "premium" ? "var(--lime)" : "var(--text-muted)" }}>
                      {u.plan}
                    </td>
                    <td style={{ color: u.status === "active" ? "var(--lime)" : "var(--gold)", fontWeight: 700 }}>
                      {u.status}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="tl-btn tl-btn-secondary"
                          style={{ minHeight: 36, padding: "0 12px", fontSize: 13 }}
                          onClick={() => toggleUserStatus(u)}
                        >
                          {u.status === "active" ? "Mute" : "Restore"}
                        </button>
                        <button
                          type="button"
                          className="tl-btn tl-btn-ghost"
                          style={{ minHeight: 36, padding: "0 12px", fontSize: 13 }}
                          onClick={() =>
                            patchUser(u, { plan: u.plan === "premium" ? "free" : "premium" }, `plan ${u.plan === "premium" ? "free" : "premium"}`)
                          }
                        >
                          {u.plan === "premium" ? "Downgrade" : "Grant Premium"}
                        </button>
                        <button
                          type="button"
                          className="tl-btn tl-btn-ghost"
                          style={{ minHeight: 36, padding: "0 12px", fontSize: 13 }}
                          onClick={() =>
                            patchUser(u, { role: u.role === "admin" ? "member" : "admin" }, `role ${u.role === "admin" ? "member" : "admin"}`)
                          }
                        >
                          {u.role === "admin" ? "Revoke staff" : "Make staff"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "Reports" && (
            <table className="tl-table">
              <thead>
                <tr>
                  <th>By</th>
                  <th>Target</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((r) => (
                  <tr key={r.id}>
                    <td>{r.reporterName}</td>
                    <td>{r.targetLabel}</td>
                    <td style={{ color: "var(--text-muted)" }}>{r.reason}</td>
                    <td style={{ color: r.status === "Actioned" || r.status === "Closed" ? "var(--lime)" : "var(--gold)", fontWeight: 700 }}>
                      {r.status}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="tl-btn tl-btn-secondary"
                        style={{ minHeight: 36, padding: "0 14px", fontSize: 13 }}
                        onClick={() =>
                          updateReport(r.id, r.status === "Closed" ? "New" : "Closed")
                        }
                      >
                        {r.status === "Closed" ? "Reopen" : "Close"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "Takedowns" && (
            <table className="tl-table">
              <thead>
                <tr>
                  <th>From</th>
                  <th>Stream link</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTakedowns.map((r) => (
                  <tr key={r.id}>
                    <td>{r.reporterName}</td>
                    <td>{r.targetLabel}</td>
                    <td style={{ color: "var(--text-muted)" }}>{r.reason}</td>
                    <td style={{ color: r.status === "Removed" ? "var(--lime)" : "var(--gold)", fontWeight: 700 }}>
                      {r.status}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="tl-btn tl-btn-secondary"
                        style={{ minHeight: 36, padding: "0 14px", fontSize: 13 }}
                        onClick={() =>
                          updateReport(r.id, r.status === "Removed" ? "Waiting" : "Removed")
                        }
                      >
                        {r.status === "Removed" ? "Reopen" : "Mark removed"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AdminGate>
  );
}
