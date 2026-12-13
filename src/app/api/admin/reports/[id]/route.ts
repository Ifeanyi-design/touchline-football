import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const reportUpdateSchema = z.object({
  status: z.enum(["New", "Waiting", "Seen", "Actioned", "Removed", "Closed", "Disputed"]),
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
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }
  const body = await req.json();
  const parsed = reportUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const [updated] = await db
    .update(reports)
    .set({ status: parsed.data.status })
    .where(eq(reports.id, Number(id)))
    .returning();

  return NextResponse.json({ report: updated });
}
