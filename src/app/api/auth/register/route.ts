import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import {
  computeInitials,
  createSession,
  hashPassword,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Display name must be at least 2 characters").max(40),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid sign-up details" },
        { status: 400 }
      );
    }

    const { displayName, email, password } = parsed.data;
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with that email already exists. Try logging in." },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(users)
      .values({
        displayName,
        email,
        passwordHash: hashPassword(password),
        initials: computeInitials(displayName),
        role: "member",
        plan: "free",
        status: "active",
      })
      .returning({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        initials: users.initials,
        role: users.role,
        plan: users.plan,
      });

    await db.insert(notifications).values({
      userId: created.id,
      title: `Welcome to Touchline, ${created.displayName}`,
      meta: "Just now · Personalise your clubs and alerts",
      href: "/onboarding",
      cta: "Personalise",
      isRead: false,
    });

    const token = await createSession(created.id, "Web browser");
    const response = NextResponse.json({ user: created }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Registration failed" },
      { status: 500 }
    );
  }
}
