import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { follows } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const followSchema = z.object({
  entityType: z.enum(["team", "competition", "player", "alert"]),
  entitySlug: z.string().trim().min(1).max(120),
  entityName: z.string().trim().min(1).max(120),
  entityMeta: z.string().trim().max(160).optional().default(""),
});

async function listFollows(userId: number) {
  return db.select().from(follows).where(eq(follows.userId, userId));
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ follows: [] });
  return NextResponse.json(
    { follows: await listFollows(user.id) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Sign in to follow clubs and competitions.");

  const limited = await rateLimit({ key: `follows:${user.id}`, ...limits.follows });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many changes. Try again in a minute.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = followSchema.safeParse(body.data);
  if (!parsed.success) return apiError("bad_request", "Invalid follow payload");

  const { entityType, entitySlug, entityName, entityMeta } = parsed.data;

  await db
    .insert(follows)
    .values({
      userId: user.id,
      entityType,
      entitySlug,
      entityName: cleanText(entityName, 120),
      entityMeta: cleanText(entityMeta, 160),
    })
    .onConflictDoNothing();

  return NextResponse.json({ ok: true, follows: await listFollows(user.id) }, { status: 201 });
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Sign in required");

  const { searchParams } = new URL(req.url);
  const entityType = searchParams.get("entityType") ?? "";
  const entitySlug = searchParams.get("entitySlug") ?? "";

  if (!entityType || !entitySlug) {
    return apiError("bad_request", "Missing parameters");
  }

  await db
    .delete(follows)
    .where(
      and(
        eq(follows.userId, user.id),
        eq(follows.entityType, entityType),
        eq(follows.entitySlug, entitySlug)
      )
    );

  return NextResponse.json({ ok: true, follows: await listFollows(user.id) });
}
