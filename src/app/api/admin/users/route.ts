import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireStaff } from "@/lib/admin";
import { apiError, isSameOrigin, readJson } from "@/lib/http";

const userActionSchema = z
  .object({
    userId: z.number().int().positive(),
    status: z.enum(["active", "muted", "suspended"]).optional(),
    plan: z.enum(["free", "premium"]).optional(),
    role: z.enum(["member", "admin"]).optional(),
  })
  .refine((value) => value.status || value.plan || value.role, {
    message: "Nothing to update.",
  });

export async function GET() {
  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const rows = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      role: users.role,
      plan: users.plan,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  return NextResponse.json(
    { users: rows },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = userActionSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid user update");
  }

  const { userId, status, plan, role } = parsed.data;

  // Staff cannot demote, suspend or downgrade themselves — otherwise a single
  // misclick can lock the last administrator out of the console.
  if (userId === staff.user.id && (status === "suspended" || role === "member" || plan === "free")) {
    return apiError("bad_request", "You cannot downgrade or suspend your own account.");
  }

  if (role === "member") {
    const [admins] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.role, "admin"));
    if (Number(admins?.count ?? 0) <= 1) {
      return apiError("bad_request", "Keep at least one staff account.");
    }
  }

  try {
    const [updated] = await db
      .update(users)
      .set({
        ...(status ? { status } : {}),
        ...(plan ? { plan } : {}),
        ...(role ? { role } : {}),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        role: users.role,
        plan: users.plan,
        status: users.status,
      });

    if (!updated) return apiError("not_found", "That account no longer exists.");
    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("[admin/users] update failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "Could not update the account.");
  }
}
