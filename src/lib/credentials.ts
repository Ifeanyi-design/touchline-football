import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { assertSessionSecret, isProduction, resetTokenTtlMinutes, sessionTtlDays } from "@/lib/config";

/**
 * Pure credential cryptography — no database, no Next.js request context.
 *
 * Everything in here is deterministic given its inputs and the configured
 * SESSION_SECRET, which makes the whole module unit-testable (see
 * tests/credentials.test.ts). `auth.ts` re-exports these and adds the
 * database-backed session functions on top.
 */

// ---------------------------------------------------------------------------
// Passwords (scrypt)
// ---------------------------------------------------------------------------

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return timingSafeEqual(derived, original);
}

export function computeInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "TL";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

// ---------------------------------------------------------------------------
// HMAC signing
// ---------------------------------------------------------------------------

function sign(value: string): string {
  return createHmac("sha256", assertSessionSecret()).update(value).digest("base64url");
}

/**
 * Cookies carry `<id>.<signature>`. The signature is checked before the database
 * is touched, so a forged or corrupted cookie costs one HMAC instead of a query,
 * and a stolen database dump alone cannot mint a working session.
 */
export function signSessionId(id: string): string {
  return `${id}.${sign(id)}`;
}

export function readSessionId(raw: string): string | null {
  const separator = raw.lastIndexOf(".");
  if (separator <= 0) return null;
  const id = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);
  const expected = sign(id);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return id;
}

export function sessionCookieOptions(maxAgeSeconds = sessionTtlDays * 24 * 60 * 60) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProduction,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return "Web browser";
  const ua = userAgent.toLowerCase();
  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("chrome") && !ua.includes("chromium")
      ? "Chrome"
      : ua.includes("safari") && !ua.includes("chrome")
        ? "Safari"
        : ua.includes("firefox")
          ? "Firefox"
          : "Browser";
  const platform = ua.includes("iphone")
    ? "iPhone"
    : ua.includes("ipad")
      ? "iPad"
      : ua.includes("android")
        ? "Android"
        : ua.includes("mac os")
          ? "macOS"
          : ua.includes("windows")
            ? "Windows"
            : ua.includes("linux")
              ? "Linux"
              : "device";
  return `${browser} on ${platform}`;
}

// ---------------------------------------------------------------------------
// Password reset tokens (stateless, single use)
// ---------------------------------------------------------------------------

function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
}

export interface ResetTokenPayload {
  userId: number;
  expiresAt: number;
  fingerprint: string;
}

/**
 * Reset links are signed rather than stored. The payload is bound to the current
 * password hash, so using a link changes the hash and invalidates the link —
 * which gives single-use behaviour without another table or a cleanup job.
 */
export function createResetToken(userId: number, passwordHash: string): string {
  const payload: ResetTokenPayload = {
    userId,
    expiresAt: Date.now() + resetTokenTtlMinutes * 60 * 1000,
    fingerprint: passwordFingerprint(passwordHash),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifyResetToken(token: string): ResetTokenPayload | null {
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);

  const a = Buffer.from(signature);
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ResetTokenPayload;
    if (!payload?.userId || !payload?.expiresAt || !payload?.fingerprint) return null;
    if (payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function resetTokenMatchesPassword(token: string, passwordHash: string): boolean {
  const payload = verifyResetToken(token);
  if (!payload) return false;
  return payload.fingerprint === passwordFingerprint(passwordHash);
}

export function resetTokenPayload(token: string): ResetTokenPayload | null {
  return verifyResetToken(token);
}
