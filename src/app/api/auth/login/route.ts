import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, SESSION_COOKIE_NAME, verifyPassword } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Enter your password"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login details" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "That email or password is not right. Try again or reset it." },
        { status: 401 }
      );
    }

    if (user.status === "suspended") {
      return NextResponse.json(
        { error: "This account is suspended. Contact support for help." },
        { status: 403 }
      );
    }

    const token = await createSession(user.id, "Web browser");
    const response = NextResponse.json({
      user: {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        initials: user.initials,
        role: user.role,
        plan: user.plan,
        status: user.status,
        favoriteClub: user.favoriteClub,
        dataSaver: user.dataSaver,
        spoilerFree: user.spoilerFree,
        commentaryLang: user.commentaryLang,
        captionsEnabled: user.captionsEnabled,
        goalAlerts: user.goalAlerts,
        kickoffReminders: user.kickoffReminders,
        emailSummary: user.emailSummary,
      },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Login failed" },
      { status: 500 }
    );
  }
}
