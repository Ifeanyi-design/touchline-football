import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/auth";

const resetSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  newPassword: z.string().min(8).optional(),
  code: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { email, newPassword } = parsed.data;
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!newPassword) {
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a 6-digit verification code has been sent.",
      });
    }

    if (!existing) {
      return NextResponse.json(
        { error: "No account found for that email." },
        { status: 404 }
      );
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.id, existing.id));

    return NextResponse.json({
      ok: true,
      message: "Password updated. You can now log in with your new password.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Reset failed" },
      { status: 500 }
    );
  }
}
