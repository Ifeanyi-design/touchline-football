import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const userActionSchema = z.object({
  userId: z.number().int(),
  status: z.enum(["active", "muted", "suspended"]),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }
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

  return NextResponse.json({ users: rows });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = userActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user update" }, { status: 400 });
  }
  const [updated] = await db
    .update(users)
    .set({ status: parsed.data.status })
    .where(eq(users.id, parsed.data.userId))
    .returning({
      id: users.id,
      displayName: users.displayName,
      email: users.email,
      status: users.status,
    });
  return NextResponse.json({ user: updated });
}
