import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { libraryItems, notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const itemSchema = z.object({
  kind: z.enum(["saved", "history", "reminder", "clip"]),
  targetType: z.enum(["match", "video", "article", "clip"]),
  targetId: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  meta: z.string().trim().max(160).default(""),
  // Only internal paths: a stored absolute URL would turn the library into an
  // open redirect the moment it is rendered as a link.
  href: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .refine((value) => value.startsWith("/") && !value.startsWith("//"), {
      message: "Invalid link",
    }),
  progressPct: z.number().int().min(0).max(100).optional().default(0),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ items: [], notifications: [] });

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

  return NextResponse.json(
    { items, notifications: notifs },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) {
    return apiError("unauthorized", "Create a free account to save items, set reminders, or make clips.");
  }

  const limited = await rateLimit({ key: `library:${user.id}`, ...limits.library });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many changes. Try again in a minute.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  if ((body.data as { action?: string })?.action === "mark_all_read") {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, user.id));
    return NextResponse.json({ ok: true });
  }

  const parsed = itemSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid library item");
  }

  const data = parsed.data;

  // Upsert instead of select-then-insert: two quick taps used to be able to race
  // each other and create duplicate rows.
  const [item] = await db
    .insert(libraryItems)
    .values({
      userId: user.id,
      kind: data.kind,
      targetType: data.targetType,
      targetId: data.targetId,
      title: cleanText(data.title, 160),
      meta: cleanText(data.meta, 160),
      href: data.href,
      progressPct: data.progressPct,
    })
    .onConflictDoUpdate({
      target: [libraryItems.userId, libraryItems.kind, libraryItems.targetId],
      set: {
        title: cleanText(data.title, 160),
        meta: cleanText(data.meta, 160),
        progressPct: data.progressPct,
      },
    })
    .returning();

  if (data.kind === "reminder") {
    await db.insert(notifications).values({
      userId: user.id,
      title: `Reminder set: ${cleanText(data.title, 120)}`,
      meta: cleanText(data.meta, 120) || "We will alert you before kick-off",
      href: data.href,
      cta: "Preview",
      isRead: false,
    });
  }

  return NextResponse.json({ item }, { status: 201 });
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Sign in required");

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const kind = searchParams.get("kind");

  if (kind === "history") {
    await db
      .delete(libraryItems)
      .where(and(eq(libraryItems.userId, user.id), eq(libraryItems.kind, "history")));
    return NextResponse.json({ ok: true });
  }

  if (id && /^\d+$/.test(id)) {
    await db
      .delete(libraryItems)
      .where(and(eq(libraryItems.userId, user.id), eq(libraryItems.id, Number(id))));
    return NextResponse.json({ ok: true });
  }

  return apiError("bad_request", "Missing id or kind");
}
