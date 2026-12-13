"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";

export default function PlansPage() {
  const router = useRouter();
  const { user, refreshUser, showToast } = useApp();
  const [payMethod, setPayMethod] = useState("Card");
  const [promo, setPromo] = useState("");
  const [busy, setBusy] = useState(false);

  const discount = promo.trim().toUpperCase() === "TOUCH10" ? 350 : 0;
  const total = 3500 - discount;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      showToast("Create a free account first to activate Premium", "sky");
      router.push("/auth");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "premium" }),
      });
      if (res.ok) {
        await refreshUser();
        showToast("Welcome to Touchline Premium! 4-game Multiview unlocked.");
        router.push("/multiview");
      }
    } finally {
      setBusy(false);
    }
  }

  const plans = [
    {
      name: "Guest",
      price: "₦0 · no account",
      perks: [
        "Free live matches",
        "Highlights and replays",
        "Scores, tables and news",
        "Read the match chat",
      ],
      cta: "Start watching",
      href: "/live",
      highlight: false,
    },
    {
      name: "Free account",
      price: "₦0",
      perks: [
        "Everything for guests",
        "Follow clubs and get alerts",
        "Chat, polls and comments",
        "History, saves and 2-game multiview",
      ],
      cta: user ? "Active" : "Create account",
      href: user ? "/my-touchline" : "/auth",
      highlight: false,
    },
    {
      name: "Premium",
      price: "₦3,500 / month",
      perks: [
        "Premium matches",
        "4-game multiview",
        "Full HD 1080p streams",
        "Full-match archive & priority feeds",
      ],
      cta: user?.plan === "premium" ? "Current plan" : "Go Premium below",
      href: "#checkout",
      highlight: true,
    },
  ];

  return (
    <main className="tl-main" style={{ maxWidth: 1100 }}>
      <h1 className="tl-h1">CHOOSE HOW YOU WATCH</h1>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: 16 }}>
        {plans.map((p) => (
          <section
            key={p.name}
            className="tl-card"
            style={{
              padding: 24,
              border: `2px solid ${p.highlight ? "var(--lime)" : "var(--border)"}`,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <h2 className="tl-h2" style={{ fontSize: 28 }}>{p.name}</h2>
            <strong style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 36, color: "var(--lime)" }}>
              {p.price}
            </strong>
            {p.perks.map((k) => (
              <span key={k} style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                {k}
              </span>
            ))}
            <Link href={p.href} className="tl-btn tl-btn-primary" style={{ marginTop: "auto" }}>
              {p.cta}
            </Link>
          </section>
        ))}
      </div>

      <section id="checkout" style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
        <form
          onSubmit={handleCheckout}
          className="tl-card"
          style={{ flex: "999 1 480px", padding: 24, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <h2 className="tl-h2" style={{ fontSize: 28 }}>CHECKOUT</h2>
          <fieldset
            style={{
              border: "1px solid var(--border-strong)",
              borderRadius: 14,
              padding: "10px 16px",
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <legend style={{ padding: "0 6px", fontWeight: 600 }}>Pay with</legend>
            {["Card", "Bank transfer", "USSD or mobile money"].map((method) => (
              <label key={method} style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 42, cursor: "pointer" }}>
                <input
                  type="radio"
                  name="pay"
                  checked={payMethod === method}
                  onChange={() => setPayMethod(method)}
                />
                <span>{method}</span>
              </label>
            ))}
          </fieldset>

          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
            Demo checkout activates Touchline Premium immediately on your PostgreSQL account without charging a card.
          </p>

          <label className="tl-label">
            Promo code (try TOUCH10)
            <input
              type="text"
              className="tl-input"
              value={promo}
              onChange={(e) => setPromo(e.target.value)}
              placeholder="Optional promo code"
            />
          </label>

          <button type="submit" disabled={busy} className="tl-btn tl-btn-primary" style={{ minHeight: 50 }}>
            {busy ? "Activating Premium…" : `Activate Premium (${payMethod})`}
          </button>
        </form>

        <aside className="tl-card" style={{ flex: "1 1 280px", padding: 24, alignSelf: "start", display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 24 }}>ORDER</h2>
          <p style={{ margin: 0 }}>Premium, monthly: ₦3,500</p>
          {discount > 0 && <p style={{ margin: 0, color: "var(--lime)" }}>Promo discount: -₦{discount}</p>}
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
            Renews every month. Cancel any time in Settings.
          </p>
          <strong style={{ fontSize: 20, marginTop: 6 }}>Total today: ₦{total.toLocaleString()}</strong>
        </aside>
      </section>
    </main>
  );
}
