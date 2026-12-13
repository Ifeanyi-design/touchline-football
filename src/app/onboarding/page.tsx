"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";

const STEPS = [
  {
    title: "PICK THE CLUBS YOU FOLLOW",
    type: "team" as const,
    options: [
      { slug: "arsenal", name: "Arsenal", meta: "English Premier League" },
      { slug: "manchester-city", name: "Manchester City", meta: "English Premier League" },
      { slug: "liverpool", name: "Liverpool", meta: "English Premier League" },
      { slug: "chelsea", name: "Chelsea", meta: "English Premier League" },
      { slug: "real-madrid", name: "Real Madrid", meta: "Spanish La Liga" },
      { slug: "barcelona", name: "Barcelona", meta: "Spanish La Liga" },
      { slug: "bayern-munchen", name: "Bayern Munich", meta: "Bundesliga" },
      { slug: "paris-saint-germain", name: "Paris Saint-Germain", meta: "French Ligue 1" },
      { slug: "inter", name: "Inter Milan", meta: "Italian Serie A" },
    ],
  },
  {
    title: "PICK COMPETITIONS",
    type: "competition" as const,
    options: [
      { slug: "english-premier-league", name: "English Premier League", meta: "20 clubs · England" },
      { slug: "uefa-champions-league", name: "UEFA Champions League", meta: "36 clubs · Europe" },
      { slug: "spanish-la-liga", name: "Spanish La Liga", meta: "20 clubs · Spain" },
      { slug: "italian-serie-a", name: "Italian Serie A", meta: "20 clubs · Italy" },
      { slug: "bundesliga", name: "Bundesliga", meta: "18 clubs · Germany" },
      { slug: "caf-champions-league", name: "CAF Champions League", meta: "16 clubs · Africa" },
    ],
  },
  {
    title: "CHOOSE YOUR ALERTS",
    type: "alert" as const,
    options: [
      { slug: "kickoff", name: "Kick-off", meta: "15 minutes before start" },
      { slug: "goals", name: "Goals", meta: "Live goal alerts" },
      { slug: "red-cards", name: "Red cards", meta: "Key match incidents" },
      { slug: "full-time", name: "Full time", meta: "Final score summary" },
      { slug: "lineups", name: "Line-ups", meta: "Starting XI confirmed" },
      { slug: "weekly-summary", name: "Weekly summary", meta: "Every Monday" },
    ],
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, refreshCounts, showToast } = useApp();
  const [stepIdx, setStepIdx] = useState(0);
  const [picked, setPicked] = useState<Record<string, boolean>>({
    "team:arsenal": true,
    "competition:english-premier-league": true,
    "alert:kickoff": true,
    "alert:goals": true,
  });
  const [saving, setSaving] = useState(false);

  const current = STEPS[stepIdx];
  const progress = `${((stepIdx + 1) * 100) / STEPS.length}%`;

  function toggleOption(slug: string) {
    const key = `${current.type}:${slug}`;
    setPicked((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleNext() {
    if (stepIdx < STEPS.length - 1) {
      setStepIdx((i) => i + 1);
      return;
    }

    setSaving(true);
    try {
      if (user) {
        const selectedEntries = STEPS.flatMap((s) =>
          s.options
            .filter((o) => picked[`${s.type}:${o.slug}`])
            .map((o) => ({
              entityType: s.type,
              entitySlug: o.slug,
              entityName: o.name,
              entityMeta: o.meta,
            }))
        );

        await Promise.all(
          selectedEntries.map((entry) =>
            fetch("/api/follows", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(entry),
            })
          )
        );
        await refreshCounts();
      }
      showToast("Personal feed ready!");
      router.push("/my-touchline");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="tl-main" style={{ maxWidth: 840 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: "var(--lime)", fontWeight: 700 }}>
          Step {stepIdx + 1} of {STEPS.length}
        </span>
        <button
          type="button"
          className="tl-btn tl-btn-ghost"
          onClick={() => router.push("/my-touchline")}
        >
          Skip for now
        </button>
      </div>

      <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ width: progress, height: "100%", background: "var(--lime)", transition: "width 0.25s ease" }} />
      </div>

      <h1 className="tl-h1">{current.title}</h1>
      <p style={{ margin: 0, color: "var(--text-muted)" }}>
        Tap as many as you like. You can change your follows and alerts anytime in Settings.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
        {current.options.map((opt) => {
          const on = Boolean(picked[`${current.type}:${opt.slug}`]);
          return (
            <button
              key={opt.slug}
              type="button"
              onClick={() => toggleOption(opt.slug)}
              style={{
                minHeight: 72,
                padding: "14px 16px",
                borderRadius: 16,
                border: `2px solid ${on ? "var(--lime)" : "var(--border)"}`,
                background: "var(--surface)",
                color: "var(--text)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <span>
                <strong style={{ display: "block", fontSize: 15 }}>{opt.name}</strong>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{opt.meta}</span>
              </span>
              <span
                style={{
                  color: on ? "var(--lime)" : "var(--text-muted)",
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                {on ? "Selected" : "Add"}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        {stepIdx > 0 && (
          <button
            type="button"
            className="tl-btn tl-btn-secondary"
            onClick={() => setStepIdx((i) => i - 1)}
          >
            Back
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          className="tl-btn tl-btn-primary"
          style={{ minWidth: 160 }}
          onClick={handleNext}
        >
          {saving ? "Saving…" : stepIdx < STEPS.length - 1 ? "Next" : "Finish setup"}
        </button>
      </div>
    </main>
  );
}
