import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { follows } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const followSchema = z.object({
  entityType: z.enum(["team", "competition", "player", "alert"]),
  entitySlug: z.string().trim().min(1),
  entityName: z.string().trim().min(1),
  entityMeta: z.string().optional().default(""),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ follows: [] });
  }
  const rows = await db
    .select()
    .from(follows)
    .where(eq(follows.userId, user.id));
  return NextResponse.json({ follows: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to follow clubs and competitions." },
      { status: 401 }
    );
  }
  const body = await req.json();
  const parsed = followSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid follow payload" }, { status: 400 });
  }

  const { entityType, entitySlug, entityName, entityMeta } = parsed.data;
  await db
    .insert(follows)
    .values({
      userId: user.id,
      entityType,
      entitySlug,
      entityName,
      entityMeta,
    })
    .onConflictDoNothing();

  const rows = await db
    .select()
    .from(follows)
    .where(eq(follows.userId, user.id));
  return NextResponse.json({ ok: true, follows: rows }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const entityType = searchParams.get("entityType") ?? "";
  const entitySlug = searchParams.get("entitySlug") ?? "";

  if (!entityType || !entitySlug) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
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

  const rows = await db
    .select()
    .from(follows)
    .where(eq(follows.userId, user.id));
  return NextResponse.json({ ok: true, follows: rows });
}
