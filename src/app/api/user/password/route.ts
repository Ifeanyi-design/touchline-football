import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  getCurrentUser,
  hashPassword,
  revokeOtherSessions,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";
import { apiError, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const schema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(200),
  newPassword: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(200, "That password is too long")
    .refine((value) => /[a-zA-Z]/.test(value) && /[0-9]/.test(value), {
      message: "Include at least one letter and one number",
    }),
});

/**
 * Changing a password requires proving you know the current one. Without that,
 * anyone holding a borrowed or stolen session could lock the owner out.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Sign in required");

  const limited = await rateLimit({
    key: `password-change:${user.id}:${clientIp(req)}`,
    ...limits.passwordChange,
  });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many attempts. Try again in a few minutes.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = schema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid password details");
  }

  try {
    const [record] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (!record || !verifyPassword(parsed.data.currentPassword, record.passwordHash)) {
      return apiError("unauthorized", "Your current password is not right.");
    }

    if (verifyPassword(parsed.data.newPassword, record.passwordHash)) {
      return apiError("bad_request", "Choose a password you have not used before.");
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(parsed.data.newPassword) })
      .where(eq(users.id, user.id));

    // Sign out every other device: if the old password leaked, the attacker's
    // session dies with it.
    const cookieStore = await cookies();
    await revokeOtherSessions(user.id, cookieStore.get(SESSION_COOKIE_NAME)?.value);

    return NextResponse.json({ ok: true, message: "Password updated. Other devices were signed out." });
  } catch (error) {
    console.error("[password] change failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not update the password. Please try again.");
  }
}
