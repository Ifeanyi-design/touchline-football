/**
 * Central, typed access to environment configuration.
 *
 * Everything reads from here instead of touching `process.env` directly so that
 * a missing or weak setting fails loudly in one place, and so deployments can be
 * audited by reading a single file.
 */

const DEV_FALLBACK_SECRET = "touchline-insecure-development-secret-do-not-use-in-production";

function readString(name: string, fallback = ""): string {
  const value = process.env[name];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : fallback;
}

function readBool(name: string, fallback = false): boolean {
  const value = readString(name).toLowerCase();
  if (value === "") return fallback;
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

export const isProduction = process.env.NODE_ENV === "production";
export const isVercel = Boolean(process.env.VERCEL);

/** Public base URL, used for absolute links inside emails and metadata. */
export const appUrl = (
  readString("NEXT_PUBLIC_APP_URL") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "") ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/$/, "");

export const sessionSecret = readString("SESSION_SECRET", isProduction ? "" : DEV_FALLBACK_SECRET);

export const cronSecret = readString("CRON_SECRET");

export const emailConfig = {
  resendApiKey: readString("RESEND_API_KEY"),
  from: readString("RESET_FROM_EMAIL", "Touchline <no-reply@touchline.tv>"),
  get enabled() {
    return this.resendApiKey !== "";
  },
};

/** Shows the password-reset link in the API response. Local development only. */
export const exposeResetLink = !isProduction && readBool("AUTH_EXPOSE_RESET_LINK", true);

/** How long a password reset link stays valid. */
export const resetTokenTtlMinutes = Number(readString("AUTH_RESET_TTL_MINUTES", "30")) || 30;

/** Session lifetime in days. */
export const sessionTtlDays = Number(readString("AUTH_SESSION_TTL_DAYS", "30")) || 30;

/**
 * Number of upstream SportScore calls we are willing to make per day. The free
 * tier allows ~10,000 per IP; the sync scheduler budgets against this so a busy
 * matchday cannot silently exhaust the quota.
 */
export const upstreamDailyBudget = Number(readString("SPORTSCORE_DAILY_BUDGET", "9000")) || 9000;

let secretChecked = false;

/**
 * Called before any session or reset token is signed. In production a missing
 * SESSION_SECRET is a hard error: silently falling back to a shared constant
 * would let anyone forge a session cookie.
 */
export function assertSessionSecret(): string {
  if (sessionSecret === "") {
    throw new Error(
      "SESSION_SECRET is not configured. Set it in your environment (Vercel → Project → Settings → Environment Variables) before signing in."
    );
  }
  if (!secretChecked) {
    secretChecked = true;
    if (isProduction && sessionSecret === DEV_FALLBACK_SECRET) {
      throw new Error("SESSION_SECRET is still set to the development fallback value.");
    }
    if (isProduction && sessionSecret.length < 32) {
      console.warn("[config] SESSION_SECRET is shorter than 32 characters; use a 64-char random value.");
    }
  }
  return sessionSecret;
}
