"use client";

import { useState } from "react";

interface ClubBadgeProps {
  name: string;
  shortCode?: string;
  logo?: string | null;
  color?: string;
  size?: number;
  ring?: boolean;
}

export function ClubBadge({
  name,
  shortCode,
  logo,
  color = "#6FB7FF",
  size = 44,
  ring = false,
}: ClubBadgeProps) {
  const [failed, setFailed] = useState(false);
  const label =
    shortCode ||
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 3) ||
    "FC";

  if (logo && !failed) {
    return (
      <span
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          background: "rgba(241, 245, 243, 0.94)",
          padding: Math.max(3, Math.round(size * 0.12)),
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          boxShadow: ring ? `0 0 0 5px ${color}44` : undefined,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logo}
          alt={name}
          width={size}
          height={size}
          loading="lazy"
          onError={() => setFailed(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
      </span>
    );
  }

  return (
    <span
      aria-label={name}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
        color: "#0B0F0E",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontFamily: "var(--font-display)",
        fontWeight: 800,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        letterSpacing: "0.02em",
        boxShadow: ring ? `0 0 0 5px ${color}44` : undefined,
      }}
    >
      {label}
    </span>
  );
}
