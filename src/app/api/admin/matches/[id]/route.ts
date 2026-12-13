import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const patchMatchSchema = z.object({
  status: z.enum(["live", "upcoming", "finished"]).optional(),
  homeScore: z.number().int().min(0).optional(),
  awayScore: z.number().int().min(0).optional(),
  liveMinute: z.string().optional().nullable(),
  accessTier: z.enum(["free", "account", "premium"]).optional(),
  streamHealth: z.enum(["Good", "Weak signal", "Offline"]).optional(),
  rightsCleared: z.boolean().optional(),
  rightsHolder: z.string().optional(),
  streamEmbedUrl: z.string().optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }
  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const [updated] = await db
    .update(matches)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(matches.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }
  return NextResponse.json({ match: updated });
}
