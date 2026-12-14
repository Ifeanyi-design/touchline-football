import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createResetToken, hashPassword, resetTokenMatchesPassword, verifyResetToken } from "@/lib/auth";
import { exposeResetLink } from "@/lib/config";
import { passwordResetEmail, sendEmail } from "@/lib/email";
import { apiError, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

/**
 * Step 1 — request a reset.
 *
 * Always answers with the same message, whether or not the address exists, so
 * the endpoint cannot be used to enumerate accounts.
 */
const requestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

/**
 * Step 2 — consume the link.
 *
 * The token is signed and bound to the current password hash, so it is single
 * use and expires on its own. No plaintext token is ever stored.
 */
const confirmSchema = z.object({
  token: z.string().min(20, "That reset link is not valid").max(2000),
  newPassword: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(200, "That password is too long")
    .refine((value) => /[a-zA-Z]/.test(value) && /[0-9]/.test(value), {
      message: "Include at least one letter and one number",
    }),
});

const GENERIC_MESSAGE =
  "If an account exists for that email, we have sent a reset link. It expires in 30 minutes.";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const ip = clientIp(req);
  const limited = await rateLimit({ key: `reset:${ip}`, ...limits.passwordReset });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many reset requests. Try again in an hour.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = requestSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Enter a valid email address");
  }

  const { email } = parsed.data;

  try {
    const [user] = await db
      .select({ id: users.id, displayName: users.displayName, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
    }

    const token = createResetToken(user.id, user.passwordHash);
    const mail = passwordResetEmail(user.displayName, token);
    const result = await sendEmail({ to: email, ...mail });

    return NextResponse.json({
      ok: true,
      message: GENERIC_MESSAGE,
      // Local development only: makes the flow testable without an email provider.
      ...(exposeResetLink ? { devResetUrl: mail.link } : {}),
      ...(result.delivered ? {} : { emailDelivered: false }),
    });
  } catch (error) {
    console.error("[auth/reset] failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not start the reset right now. Please try again.");
  }
}

export async function PUT(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const ip = clientIp(req);
  const limited = await rateLimit({ key: `reset-confirm:${ip}`, ...limits.passwordReset });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many attempts. Request a fresh link in a few minutes.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = confirmSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid reset details");
  }

  const { token, newPassword } = parsed.data;

  const payload = verifyResetToken(token);
  if (!payload) {
    return apiError("bad_request", "That reset link has expired or is not valid. Request a new one.");
  }

  try {
    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!user || !resetTokenMatchesPassword(token, user.passwordHash)) {
      return apiError("bad_request", "That reset link has already been used. Request a new one.");
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.id, user.id));

    // Changing the hash also invalidates the token, so this is single use.
    return NextResponse.json({
      ok: true,
      message: "Password updated. Sign in with your new password.",
    });
  } catch (error) {
    console.error("[auth/reset] confirm failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not update the password. Please try again.");
  }
}
