"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApp, type ModalKind } from "./AppProvider";

type ActiveModal = Exclude<ModalKind, null>;

function ModalBody({
  modal,
  closeModal,
}: {
  modal: ActiveModal;
  closeModal: () => void;
}) {
  const {
    showToast,
    quality,
    commentaryLang,
    setPlayerPreference,
    refreshCounts,
    user,
  } = useApp();

  const [clipTitle, setClipTitle] = useState(
    modal.type === "clip" ? `${modal.title} — key moment` : "Match highlight moment"
  );
  const [clipLen, setClipLen] = useState("15 seconds");
  const [selectedQuality, setSelectedQuality] = useState(quality);
  const [selectedAudio, setSelectedAudio] = useState(commentaryLang);
  const [remindWhen, setRemindWhen] = useState("15 minutes before");
  const [reportReason, setReportReason] = useState(
    modal.type === "report" && modal.kind === "stream_problem"
      ? "Buffering / freezing"
      : "Spam"
  );
  const [reportDetails, setReportDetails] = useState("");
  const [busy, setBusy] = useState(false);

  function downloadIcs(title: string, kickoffIso?: string, comp?: string) {
    const start = kickoffIso ? new Date(kickoffIso) : new Date(Date.now() + 3600_000);
    const end = new Date(start.getTime() + 105 * 60_000);
    const fmt = (d: Date) =>
      d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Touchline Football//EN",
      "BEGIN:VEVENT",
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${comp ?? "Live on Touchline Football"}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "touchline-match.ics";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Calendar invite downloaded");
  }

  async function handleSaveClip() {
    if (modal.type !== "clip") return;
    if (!user) {
      closeModal();
      showToast("Create a free account to save clips", "sky");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "clip",
          targetType: "clip",
          targetId: `${modal.matchId}-${Date.now()}`,
          title: clipTitle,
          meta: `${clipLen} · Clip`,
          href: `/watch/${modal.matchId}`,
          progressPct: 0,
        }),
      });
      if (res.ok) {
        await refreshCounts();
        showToast("Clip saved to Your Library");
        closeModal();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSetReminder() {
    if (modal.type !== "remind") return;
    if (!user) {
      downloadIcs(modal.title, modal.kickoffIso, modal.competition);
      closeModal();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "reminder",
          targetType: "match",
          targetId: modal.matchId,
          title: modal.title,
          meta: `${remindWhen} · ${modal.competition ?? "Matchday"}`,
          href: `/match/${modal.matchId}`,
          progressPct: 0,
        }),
      });
      if (res.ok) {
        await refreshCounts();
        showToast(`Reminder set (${remindWhen})`);
        closeModal();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitReport() {
    if (modal.type !== "report") return;
    setBusy(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: modal.kind,
          matchId: modal.matchId ?? null,
          targetLabel: modal.targetLabel,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      if (res.ok) {
        showToast("Report sent to Touchline moderators");
        closeModal();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
        }}
      >
        <h1 id="tl-modal-title" className="tl-h2" style={{ fontSize: 28 }}>
          {modal.type === "share" && "Share this match"}
          {modal.type === "clip" && "Make a clip"}
          {modal.type === "quality" && "Video quality"}
          {modal.type === "audio" && "Audio and commentary"}
          {modal.type === "remind" && "Remind me"}
          {modal.type === "report" && "Report problem or message"}
          {modal.type === "cast" && "Cast to a screen"}
          {modal.type === "multiviewLayout" && "Multiview layout"}
          {modal.type === "authGate" && "Create a free account"}
          {modal.type === "premiumGate" && "This match is Premium"}
        </h1>
        <button
          type="button"
          onClick={closeModal}
          aria-label="Close modal"
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            border: "1px solid var(--border)",
            background: "var(--surface-2)",
            color: "var(--text)",
            cursor: "pointer",
            fontSize: 20,
            lineHeight: 1,
          }}
        >
          ×
        </button>
      </div>

      {modal.type === "share" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Send the link to friends. It opens the match page without spoiling scores when Spoiler-free mode is on.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              autoFocus
              className="tl-btn tl-btn-primary"
              onClick={() => {
                const url = `${window.location.origin}${modal.path}`;
                navigator.clipboard?.writeText(url);
                showToast("Link copied to clipboard");
                closeModal();
              }}
            >
              Copy link
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Watch ${modal.title} on Touchline: ${modal.path}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="tl-btn tl-btn-secondary"
            >
              WhatsApp
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                `Watching ${modal.title} on Touchline`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="tl-btn tl-btn-secondary"
            >
              X
            </a>
          </div>
        </>
      )}

      {modal.type === "clip" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Pick 15 or 30 seconds from the timeline. Clips save straight to Your Library.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            {["15 seconds", "30 seconds"].map((len) => (
              <button
                key={len}
                type="button"
                aria-pressed={clipLen === len}
                className="tl-pill-tab"
                onClick={() => setClipLen(len)}
              >
                {len}
              </button>
            ))}
          </div>
          <label className="tl-label">
            Clip title
            <input
              type="text"
              autoFocus
              className="tl-input"
              value={clipTitle}
              onChange={(e) => setClipTitle(e.target.value)}
            />
          </label>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              disabled={busy}
              className="tl-btn tl-btn-primary"
              onClick={handleSaveClip}
            >
              {busy ? "Saving…" : "Create clip"}
            </button>
            <button type="button" className="tl-btn tl-btn-ghost" onClick={closeModal}>
              Cancel
            </button>
          </div>
        </>
      )}

      {modal.type === "quality" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Auto picks the cleanest resolution your connection holds. Data saver uses about 0.4 GB/hour.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["Auto", "1080p", "720p", "480p", "Data saver"].map((q) => (
              <button
                key={q}
                type="button"
                aria-pressed={selectedQuality === q}
                className="tl-pill-tab"
                onClick={() => setSelectedQuality(q)}
              >
                {q}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              autoFocus
              className="tl-btn tl-btn-primary"
              onClick={async () => {
                await setPlayerPreference({
                  quality: selectedQuality,
                  dataSaver: selectedQuality === "Data saver",
                });
                showToast(`Quality set to ${selectedQuality}`);
                closeModal();
              }}
            >
              Apply
            </button>
            <button type="button" className="tl-btn tl-btn-ghost" onClick={closeModal}>
              Cancel
            </button>
          </div>
        </>
      )}

      {modal.type === "audio" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Choose a commentary language track where offered, or switch to stadium atmosphere only.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["English", "Pidgin", "Hausa", "Yoruba", "Igbo", "Crowd only"].map((lang) => (
              <button
                key={lang}
                type="button"
                aria-pressed={selectedAudio === lang}
                className="tl-pill-tab"
                onClick={() => setSelectedAudio(lang)}
              >
                {lang}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              autoFocus
              className="tl-btn tl-btn-primary"
              onClick={async () => {
                await setPlayerPreference({ commentaryLang: selectedAudio });
                showToast(`Commentary set to ${selectedAudio}`);
                closeModal();
              }}
            >
              Apply
            </button>
            <button type="button" className="tl-btn tl-btn-ghost" onClick={closeModal}>
              Cancel
            </button>
          </div>
        </>
      )}

      {modal.type === "remind" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            {modal.title} — get notified before kick-off or export an `.ics` event for your calendar.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["At kick-off", "15 minutes before", "1 hour before"].map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={remindWhen === opt}
                className="tl-pill-tab"
                onClick={() => setRemindWhen(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              autoFocus
              disabled={busy}
              className="tl-btn tl-btn-primary"
              onClick={handleSetReminder}
            >
              {busy ? "Saving…" : "Set reminder"}
            </button>
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              onClick={() => {
                downloadIcs(modal.title, modal.kickoffIso, modal.competition);
              }}
            >
              Download .ics
            </button>
          </div>
        </>
      )}

      {modal.type === "report" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Target: <strong style={{ color: "var(--text)" }}>{modal.targetLabel}</strong>. Moderators review every report.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {(modal.kind === "stream_problem"
              ? ["Buffering / freezing", "No audio", "Wrong match", "Blocked"]
              : ["Spam", "Abuse", "Spoiler", "Something else"]
            ).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reportReason === r}
                className="tl-pill-tab"
                onClick={() => setReportReason(r)}
              >
                {r}
              </button>
            ))}
          </div>
          <label className="tl-label">
            Details (optional)
            <textarea
              className="tl-textarea"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Describe what happened..."
            />
          </label>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              disabled={busy}
              className="tl-btn tl-btn-primary"
              onClick={handleSubmitReport}
            >
              {busy ? "Sending…" : "Send report"}
            </button>
            <button type="button" className="tl-btn tl-btn-ghost" onClick={closeModal}>
              Cancel
            </button>
          </div>
        </>
      )}

      {modal.type === "cast" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Pick a smart TV or display on the same Wi-Fi network.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {["Living Room Smart TV (AirPlay / Cast)", "Bedroom Display (Chromecast)"].map((dev) => (
              <button
                key={dev}
                type="button"
                className="tl-btn tl-btn-secondary"
                style={{ justifyContent: "space-between" }}
                onClick={() => {
                  showToast(`Connecting to ${dev}…`, "sky");
                  closeModal();
                }}
              >
                <span>{dev}</span>
                <span style={{ color: "var(--lime)", fontSize: 13 }}>Ready</span>
              </button>
            ))}
            <Link href="/help" className="tl-btn tl-btn-ghost" onClick={closeModal}>
              Not listed? Open Help
            </Link>
          </div>
        </>
      )}

      {modal.type === "multiviewLayout" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Watch up to 2 games on a free account or 4 games on Premium. Audio follows the tile you click.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["2 by 2", "Side by side", "One big, one small"].map((layout) => (
              <button
                key={layout}
                type="button"
                aria-pressed={modal.current === layout}
                className="tl-pill-tab"
                onClick={() => {
                  modal.onSelect(layout);
                  showToast(`Multiview set to ${layout}`);
                  closeModal();
                }}
              >
                {layout}
              </button>
            ))}
          </div>
        </>
      )}

      {modal.type === "authGate" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            {modal.reason ??
              "Guests can watch free streams and read match chat. Create a free account to chat, vote in polls, follow clubs, and save clips."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link
              href="/auth"
              autoFocus
              className="tl-btn tl-btn-primary"
              onClick={closeModal}
            >
              Create free account
            </Link>
            <Link href="/auth?mode=login" className="tl-btn tl-btn-secondary" onClick={closeModal}>
              Log in
            </Link>
          </div>
        </>
      )}

      {modal.type === "premiumGate" && (
        <>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Premium matches, 4-game multiview, and Full HD ad-free streams require Touchline Premium. Free matches stay free forever.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Link
              href="/plans"
              autoFocus
              className="tl-btn tl-btn-primary"
              onClick={closeModal}
            >
              See plans
            </Link>
            <Link href="/live" className="tl-btn tl-btn-secondary" onClick={closeModal}>
              See free matches
            </Link>
          </div>
        </>
      )}
    </>
  );
}

export function ModalHost() {
  const { modal, closeModal } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modal) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [modal]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) {
        dialog.close();
      }
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const modalKey = modal
    ? `${modal.type}-${"matchId" in modal ? modal.matchId : "global"}`
    : "closed";

  return (
    <dialog
      ref={dialogRef}
      className="tl-dialog"
      aria-labelledby="tl-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        closeModal();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {modal && <ModalBody key={modalKey} modal={modal} closeModal={closeModal} />}
    </dialog>
  );
}
