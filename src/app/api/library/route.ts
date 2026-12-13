import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { libraryItems, notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const itemSchema = z.object({
  kind: z.enum(["saved", "history", "reminder", "clip"]),
  targetType: z.enum(["match", "video", "article", "clip"]),
  targetId: z.string().trim().min(1),
  title: z.string().trim().min(1),
  meta: z.string().trim().default(""),
  href: z.string().trim().min(1),
  progressPct: z.number().int().min(0).max(100).optional().default(0),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ items: [], notifications: [] });
  }
  const [items, notifs] = await Promise.all([
    db
      .select()
      .from(libraryItems)
      .where(eq(libraryItems.userId, user.id))
      .orderBy(desc(libraryItems.createdAt)),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt)),
  ]);
  return NextResponse.json({ items, notifications: notifs });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Create a free account to save items, set reminders, or make clips." },
      { status: 401 }
    );
  }

  const body = await req.json();
  if (body?.action === "mark_all_read") {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, user.id));
    return NextResponse.json({ ok: true });
  }

  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid library item" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  // Avoid duplicate saved/reminder for same target
  const existing = await db
    .select()
    .from(libraryItems)
    .where(
      and(
        eq(libraryItems.userId, user.id),
        eq(libraryItems.kind, data.kind),
        eq(libraryItems.targetId, data.targetId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    const [updated] = await db
      .update(libraryItems)
      .set({
        title: data.title,
        meta: data.meta,
        progressPct: data.progressPct,
      })
      .where(eq(libraryItems.id, existing[0].id))
      .returning();
    return NextResponse.json({ item: updated });
  }

  const [created] = await db
    .insert(libraryItems)
    .values({
      userId: user.id,
      ...data,
    })
    .returning();

  if (data.kind === "reminder") {
    await db.insert(notifications).values({
      userId: user.id,
      title: `Reminder set: ${data.title}`,
      meta: data.meta || "We will alert you before kick-off",
      href: data.href,
      cta: "Preview",
      isRead: false,
    });
  }

  return NextResponse.json({ item: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const kind = searchParams.get("kind");

  if (kind === "history") {
    await db
      .delete(libraryItems)
      .where(
        and(eq(libraryItems.userId, user.id), eq(libraryItems.kind, "history"))
      );
    return NextResponse.json({ ok: true });
  }

  if (id && /^\d+$/.test(id)) {
    await db
      .delete(libraryItems)
      .where(
        and(eq(libraryItems.userId, user.id), eq(libraryItems.id, Number(id)))
      );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Missing id or kind" }, { status: 400 });
}
