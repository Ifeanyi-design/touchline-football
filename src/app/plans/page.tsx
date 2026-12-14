"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Info } from "lucide-react";
import { useApp } from "@/components/AppProvider";

const PREMIUM_PRICE = "₦3,500 / month";

export default function PlansPage() {
  const router = useRouter();
  const { user, refreshUser, showToast } = useApp();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function requestPremium(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!user) {
      showToast("Create a free account first", "sky");
      router.push("/auth?mode=register");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/plans/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "premium", note }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not send the request.");
        return;
      }
      setMessage(json.message);
      await refreshUser();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const plans = [
    {
      name: "Guest",
      price: "₦0",
      note: "No account needed",
      perks: ["Scores, fixtures and tables", "Match timeline and stats", "Highlights and news", "Read match chat"],
      cta: "Browse as a guest",
      href: "/fixtures",
      highlight: false,
    },
    {
      name: "Free account",
      price: "₦0",
      note: "Email and password",
      perks: [
        "Everything for guests",
        "Follow clubs and get goal alerts",
        "Kick-off reminders",
        "Chat, polls, saved items and history",
      ],
      cta: user ? "Active on this account" : "Create account",
      href: user ? "/my-touchline" : "/auth?mode=register",
      highlight: false,
    },
    {
      name: "Premium",
      price: PREMIUM_PRICE,
      note: "Request access",
      perks: [
        "Everything in the free account",
        "Premium match access where rights allow",
        "Four-game multiview",
        "Full-match archive",
      ],
      cta: user?.plan === "premium" ? "Active on this account" : "Request Premium",
      href: "#request",
      highlight: true,
    },
  ];

  return (
    <main className="tl-main" style={{ maxWidth: 1100 }}>
      <h1 className="tl-h1">CHOOSE HOW YOU WATCH</h1>

      <div className="tl-callout">
        <Info size={18} aria-hidden="true" />
        <span>
          Billing is not connected yet. Premium requests are queued for staff and activated manually — nothing is
          charged and no card details are collected on this page.
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(270px, 100%), 1fr))", gap: 16 }}>
        {plans.map((plan) => (
          <section
            key={plan.name}
            className="tl-card"
            style={{
              padding: 24,
              border: `2px solid ${plan.highlight ? "var(--lime)" : "var(--border)"}`,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div>
              <h2 className="tl-h2" style={{ fontSize: 28 }}>
                {plan.name}
              </h2>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{plan.note}</span>
            </div>
            <strong style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 34, color: "var(--lime)" }}>
              {plan.price}
            </strong>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {plan.perks.map((perk) => (
                <li key={perk} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 15 }}>
                  <CheckCircle2 size={16} aria-hidden="true" color="var(--lime)" style={{ marginTop: 3, flexShrink: 0 }} />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
            <Link href={plan.href} className="tl-btn tl-btn-primary" style={{ marginTop: "auto" }}>
              {plan.cta}
            </Link>
          </section>
        ))}
      </div>

      <section id="request" className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 620 }}>
        <h2 className="tl-h2" style={{ fontSize: 26 }}>
          REQUEST PREMIUM
        </h2>

        {user?.plan === "premium" ? (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Premium is already active on {user.email}. Manage it from{" "}
            <Link href="/settings">settings</Link>.
          </p>
        ) : (
          <form onSubmit={requestPremium} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
              Tell us which matches you are after. Requests are reviewed by staff; you will get a notification when the
              plan changes.
            </p>
            <label className="tl-label">
              Note (optional)
              <textarea
                className="tl-textarea"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Champions League nights and the derby"
              />
            </label>
            {error && (
              <span role="alert" style={{ color: "var(--coral-soft)", fontSize: 14 }}>
                {error}
              </span>
            )}
            {message && (
              <span role="status" style={{ color: "var(--lime)", fontSize: 14, fontWeight: 600 }}>
                {message}
              </span>
            )}
            <div>
              <button type="submit" disabled={busy} className="tl-btn tl-btn-primary" style={{ minHeight: 48 }}>
                {busy ? "Sending…" : user ? "Send request" : "Create an account first"}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
