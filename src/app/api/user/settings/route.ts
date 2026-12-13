import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import {
  computeInitials,
  getCurrentUser,
  hashPassword,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

const settingsSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  favoriteClub: z.string().trim().optional(),
  dataSaver: z.boolean().optional(),
  spoilerFree: z.boolean().optional(),
  commentaryLang: z.string().trim().optional(),
  captionsEnabled: z.boolean().optional(),
  goalAlerts: z.boolean().optional(),
  kickoffReminders: z.boolean().optional(),
  emailSummary: z.boolean().optional(),
  plan: z.enum(["free", "premium"]).optional(),
  newPassword: z.string().min(8).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.displayName !== undefined) {
    updates.displayName = d.displayName;
    updates.initials = computeInitials(d.displayName);
  }
  if (d.favoriteClub !== undefined) updates.favoriteClub = d.favoriteClub;
  if (d.dataSaver !== undefined) updates.dataSaver = d.dataSaver;
  if (d.spoilerFree !== undefined) updates.spoilerFree = d.spoilerFree;
  if (d.commentaryLang !== undefined) updates.commentaryLang = d.commentaryLang;
  if (d.captionsEnabled !== undefined) updates.captionsEnabled = d.captionsEnabled;
  if (d.goalAlerts !== undefined) updates.goalAlerts = d.goalAlerts;
  if (d.kickoffReminders !== undefined) updates.kickoffReminders = d.kickoffReminders;
  if (d.emailSummary !== undefined) updates.emailSummary = d.emailSummary;
  if (d.plan !== undefined) updates.plan = d.plan;
  if (d.newPassword !== undefined) updates.passwordHash = hashPassword(d.newPassword);

  const [updated] = await db
    .update(users)
    .set(updates)
    .where(eq(users.id, user.id))
    .returning({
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
    });

  if (d.plan === "premium") {
    await db.insert(notifications).values({
      userId: user.id,
      title: "Touchline Premium activated",
      meta: "4-game multiview, Full HD and Premium matches unlocked",
      href: "/multiview",
      cta: "Open Multiview",
      isRead: false,
    });
  }

  return NextResponse.json({ user: updated });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  await db.delete(users).where(eq(users.id, user.id));
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
