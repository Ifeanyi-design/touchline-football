import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { computeInitials, getCurrentUser, SESSION_COOKIE_NAME } from "@/lib/auth";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

/**
 * Only preferences live here. Plan, role, status and password are deliberately
 * absent: those are privilege-bearing fields and are changed through the
 * dedicated endpoints that verify who is asking.
 */
const settingsSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  favoriteClub: z.string().trim().max(60).optional(),
  dataSaver: z.boolean().optional(),
  spoilerFree: z.boolean().optional(),
  commentaryLang: z.enum(["English", "Spanish", "French", "Portuguese", "Crowd only"]).optional(),
  captionsEnabled: z.boolean().optional(),
  goalAlerts: z.boolean().optional(),
  kickoffReminders: z.boolean().optional(),
  emailSummary: z.boolean().optional(),
});

const PUBLIC_FIELDS = {
  id: users.id,
  displayName: users.displayName,
  email: users.email,
  initials: users.initials,
  role: users.role,
  plan: users.plan,
  status: users.status,
  favoriteClub: users.favoriteClub,
  dataSaver: users.dataSaver,
  spoilerFree: users.spoilerFree,
  commentaryLang: users.commentaryLang,
  captionsEnabled: users.captionsEnabled,
  goalAlerts: users.goalAlerts,
  kickoffReminders: users.kickoffReminders,
  emailSummary: users.emailSummary,
};

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Not signed in");
  return NextResponse.json({ user }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Sign in required");

  const limited = await rateLimit({ key: `settings:${user.id}`, ...limits.settings });
  if (!limited.ok) {
    return apiError("rate_limited", "Slow down a moment and try again.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = settingsSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid settings");
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.displayName !== undefined) {
    updates.displayName = cleanText(d.displayName, 40);
    updates.initials = computeInitials(updates.displayName as string);
  }
  if (d.favoriteClub !== undefined) updates.favoriteClub = cleanText(d.favoriteClub, 60);
  if (d.dataSaver !== undefined) updates.dataSaver = d.dataSaver;
  if (d.spoilerFree !== undefined) updates.spoilerFree = d.spoilerFree;
  if (d.commentaryLang !== undefined) updates.commentaryLang = d.commentaryLang;
  if (d.captionsEnabled !== undefined) updates.captionsEnabled = d.captionsEnabled;
  if (d.goalAlerts !== undefined) updates.goalAlerts = d.goalAlerts;
  if (d.kickoffReminders !== undefined) updates.kickoffReminders = d.kickoffReminders;
  if (d.emailSummary !== undefined) updates.emailSummary = d.emailSummary;

  if (Object.keys(updates).length === 0) {
    return apiError("bad_request", "No changes were supplied.");
  }

  try {
    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning(PUBLIC_FIELDS);

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("[settings] update failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not save your settings. Please try again.");
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Sign in required");

  const limited = await rateLimit({ key: `delete-account:${user.id}`, limit: 3, windowSeconds: 3600 });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many attempts. Try again later.", {
      headers: rateLimitHeaders(limited),
    });
  }

  // Deleting an account requires the password again: a borrowed session should
  // not be enough to destroy someone's data.
  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = z.object({ password: z.string().min(1) }).safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", "Enter your password to confirm account deletion.");
  }

  try {
    const [record] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    const { verifyPassword } = await import("@/lib/auth");
    if (!record || !verifyPassword(parsed.data.password, record.passwordHash)) {
      return apiError("unauthorized", "That password is not right.");
    }

    await db.delete(users).where(eq(users.id, user.id));
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  } catch (error) {
    console.error("[settings] delete failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not delete the account. Please try again.");
  }
}
