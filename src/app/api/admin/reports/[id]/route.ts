import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireStaff } from "@/lib/admin";
import { apiError, isSameOrigin, readJson } from "@/lib/http";

const reportUpdateSchema = z.object({
  status: z.enum(["New", "Waiting", "Seen", "Actioned", "Removed", "Closed", "Disputed"]),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const { id } = await context.params;
  if (!/^\d+$/.test(id)) return apiError("bad_request", "Invalid report ID");

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = reportUpdateSchema.safeParse(body.data);
  if (!parsed.success) return apiError("bad_request", "Invalid status");

  const [updated] = await db
    .update(reports)
    .set({ status: parsed.data.status })
    .where(eq(reports.id, Number(id)))
    .returning();

  if (!updated) return apiError("not_found", "That report no longer exists.");
  return NextResponse.json({ report: updated });
}
