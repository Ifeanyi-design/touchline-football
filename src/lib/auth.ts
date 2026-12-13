import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq, gt, and } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";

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

export async function createSession(userId: number, deviceLabel = "Web browser"): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    id: token,
    userId,
    deviceLabel,
    expiresAt,
  });
  return token;
}

export async function deleteSession(token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, token));
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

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
      .where(and(eq(sessions.id, token), gt(sessions.expiresAt, new Date())))
      .limit(1);

    return rows[0] ?? null;
  } catch {
    return null;
  }
}
