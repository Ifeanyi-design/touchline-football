"use client";

import { useApp } from "./AppProvider";

export function ToastViewport() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 92,
        transform: "translateX(-50%)",
        zIndex: 70,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        width: "min(420px, calc(100vw - 24px))",
        pointerEvents: "none",
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            pointerEvents: "auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 16px",
            borderRadius: 14,
            background: "#171F1C",
            border: `1px solid ${
              t.tone === "coral"
                ? "#FF6B4A"
                : t.tone === "sky"
                ? "#6FB7FF"
                : "#C8F23C"
            }`,
            color: "#F1F5F3",
            boxShadow: "0 12px 30px rgba(0,0,0,0.55)",
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            style={{
              background: "none",
              border: 0,
              color: "#B9C5BF",
              cursor: "pointer",
              fontSize: 18,
              lineHeight: 1,
              padding: 4,
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
