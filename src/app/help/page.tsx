"use client";

import { useState } from "react";
import { useApp } from "@/components/AppProvider";

const FAQS = [
  {
    q: "Do I need an account to watch?",
    a: "No. Free live matches, highlights, scores and news work as a guest. A free account adds alerts, follows, chat, multiview and history.",
  },
  {
    q: "Why can I not watch a match?",
    a: "Some matches are only shown where we hold broadcast rights. The match page always shows live scores, stats and where to watch.",
  },
  {
    q: "Why is my video buffering?",
    a: "Switch on Data saver or pick 480p in the player Quality menu. Using a steady Wi-Fi or 4G connection also helps.",
  },
  {
    q: "How do I hide scores?",
    a: "Turn on Spoiler-free mode in Settings or on Fixtures. Replays and Catch Up hide scores until you tap Show score.",
  },
  {
    q: "How do I cancel Premium?",
    a: "Open Settings, then Plan and billing. You keep Premium access until the end of your current period.",
  },
];

const CATEGORIES = [
  { t: "Getting started", d: "Guests, accounts, devices" },
  { t: "Watching", d: "Quality, audio, captions" },
  { t: "Account", d: "Sign in, password, delete" },
  { t: "Billing", d: "Plans, receipts, refunds" },
  { t: "Alerts", d: "Goals, kick-off, reminders" },
  { t: "Rights and safety", d: "Takedowns, reporting" },
];

export default function HelpPage() {
  const { showToast } = useApp();
  const [openIdx, setOpenIdx] = useState(0);
  const [search, setSearch] = useState("");
  const [matchLabel, setMatchLabel] = useState("");
  const [problem, setProblem] = useState("Buffering or freezing");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const visibleFaqs = FAQS.filter(
    (f) =>
      !search.trim() ||
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  async function submitProblem(e: React.FormEvent) {
    e.preventDefault();
    if (!matchLabel.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "stream_problem",
          targetLabel: matchLabel.trim(),
          reason: problem,
          details,
        }),
      });
      if (res.ok) {
        setMatchLabel("");
        setDetails("");
        showToast("Stream report submitted to Touchline Ops");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tl-main tl-main-narrow">
      <h1 className="tl-h1">HOW CAN WE HELP?</h1>

      <input
        type="search"
        className="tl-input"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search help questions..."
        style={{ borderColor: "var(--lime)", fontSize: 17 }}
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
        {CATEGORIES.map((c) => (
          <div key={c.t} className="tl-card tl-card-pad" style={{ padding: 18 }}>
            <strong style={{ display: "block", fontSize: 16 }}>{c.t}</strong>
            <span style={{ color: "var(--text-muted)", fontSize: 14 }}>{c.d}</span>
          </div>
        ))}
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 className="tl-h2" style={{ fontSize: 28 }}>COMMON QUESTIONS</h2>
        {visibleFaqs.map((f, i) => {
          const isOpen = openIdx === i;
          return (
            <div key={f.q} className="tl-card" style={{ overflow: "hidden" }}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? -1 : i)}
                style={{
                  width: "100%",
                  minHeight: 56,
                  padding: "0 18px",
                  background: "none",
                  border: 0,
                  color: "var(--text)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 16,
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span>{f.q}</span>
                <span style={{ color: "var(--lime)", fontSize: 14 }}>
                  {isOpen ? "Close" : "Open"}
                </span>
              </button>
              {isOpen && (
                <p style={{ margin: 0, padding: "0 18px 16px", color: "var(--text-muted)" }}>
                  {f.a}
                </p>
              )}
            </div>
          );
        })}
      </section>

      <form
        id="report-stream"
        onSubmit={submitProblem}
        className="tl-card"
        style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}
      >
        <h2 className="tl-h2" style={{ fontSize: 28 }}>REPORT A STREAM PROBLEM</h2>
        <label className="tl-label">
          Match or page
          <input
            type="text"
            required
            className="tl-input"
            value={matchLabel}
            onChange={(e) => setMatchLabel(e.target.value)}
            placeholder="e.g. Arsenal v Real Madrid"
          />
        </label>
        <label className="tl-label">
          What happened
          <select
            className="tl-select"
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
          >
            <option>Buffering or freezing</option>
            <option>No sound</option>
            <option>Wrong match shown</option>
            <option>Captions missing</option>
          </select>
        </label>
        <label className="tl-label">
          More details (optional)
          <textarea
            className="tl-textarea"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </label>
        <div>
          <button type="submit" disabled={busy} className="tl-btn tl-btn-primary">
            {busy ? "Sending…" : "Send report"}
          </button>
        </div>
      </form>
    </main>
  );
}
