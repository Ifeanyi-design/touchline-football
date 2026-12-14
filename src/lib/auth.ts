import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { sessionTtlDays } from "@/lib/config";
import { readSessionId, signSessionId } from "@/lib/credentials";

export const SESSION_COOKIE_NAME = "touchline_session";

export interface SessionUser {
  id: number;
  displayName: string;
  email: string;
  initials: string;
  role: string;
  plan: string;
  status: string;
  favoriteClub: string | null;
  dataSaver: boolean;
  spoilerFree: boolean;
  commentaryLang: string;
  captionsEnabled: boolean;
  goalAlerts: boolean;
  kickoffReminders: boolean;
  emailSummary: boolean;
}

// Pure cryptography (passwords, tokens, cookie signing) lives in
// `@/lib/credentials` so it can be unit-tested without a database.
// Re-exported here so existing imports keep working.
export {
  computeInitials,
  createResetToken,
  describeDevice,
  hashPassword,
  readSessionId,
  resetTokenMatchesPassword,
  resetTokenPayload,
  sessionCookieOptions,
  signSessionId,
  verifyPassword,
  verifyResetToken,
} from "@/lib/credentials";
export type { ResetTokenPayload } from "@/lib/credentials";

// ---------------------------------------------------------------------------
// Session tokens (database-backed)
// ---------------------------------------------------------------------------

export async function createSession(
  userId: number,
  deviceLabel = "Web browser"
): Promise<string> {
  const id = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionTtlDays * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ id, userId, deviceLabel, expiresAt });
  return signSessionId(id);
}

export async function deleteSession(rawToken: string): Promise<void> {
  const id = readSessionId(rawToken);
  if (!id) return;
  await db.delete(sessions).where(eq(sessions.id, id));
}

/** Signs the user out everywhere except the session that made the request. */
export async function revokeOtherSessions(userId: number, keepRawToken?: string): Promise<void> {
  const keepId = keepRawToken ? readSessionId(keepRawToken) : null;
  if (keepId) {
    await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, keepId)));
    return;
  }
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

// ---------------------------------------------------------------------------
// Current user
// ---------------------------------------------------------------------------

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;

  const id = readSessionId(raw);
  if (!id) return null;

  try {
    const rows = await db
      .select({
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
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
      .limit(1);

    return rows[0] ?? null;
  } catch (error) {
    // Public pages must survive a transient database blip, so we degrade to
    // "signed out" rather than failing the whole render — but we log loudly and
    // surface the failure through /api/health so it is never silent.
    console.error("[auth] session lookup failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

export function isStaff(user: SessionUser | null): boolean {
  return user?.role === "admin";
}
