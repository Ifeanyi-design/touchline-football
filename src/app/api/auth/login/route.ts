import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  describeDevice,
  hashPassword,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";
import { apiError, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Enter your password").max(200),
});

/**
 * A dummy hash keeps the "unknown email" path roughly as expensive as the
 * "wrong password" path, so response timing does not reveal which emails exist.
 */
const DUMMY_HASH = hashPassword("touchline-timing-equaliser");

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const ip = clientIp(req);
  const limited = await rateLimit({ key: `login:${ip}`, ...limits.login });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many sign-in attempts. Try again in a few minutes.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid login details");
  }

  const { email, password } = parsed.data;

  try {
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    const passwordOk = user
      ? verifyPassword(password, user.passwordHash)
      : verifyPassword(password, DUMMY_HASH);

    if (!user || !passwordOk) {
      return apiError("unauthorized", "That email or password is not right. Try again or reset it.");
    }

    if (user.status === "suspended") {
      return apiError("forbidden", "This account is suspended. Contact support for help.");
    }

    const token = await createSession(user.id, describeDevice(req.headers.get("user-agent")));

    const response = NextResponse.json({
      user: {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        initials: user.initials,
        role: user.role,
        plan: user.plan,
        status: user.status,
        favoriteClub: user.favoriteClub,
        dataSaver: user.dataSaver,
        spoilerFree: user.spoilerFree,
        commentaryLang: user.commentaryLang,
        captionsEnabled: user.captionsEnabled,
        goalAlerts: user.goalAlerts,
        kickoffReminders: user.kickoffReminders,
        emailSummary: user.emailSummary,
      },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch (error) {
    console.error("[auth/login] failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not sign you in right now. Please try again.");
  }
}
