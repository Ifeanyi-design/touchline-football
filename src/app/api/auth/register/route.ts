import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import {
  computeInitials,
  createSession,
  describeDevice,
  hashPassword,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";
import { apiError, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Display name must be at least 2 characters").max(40),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(200, "That password is too long")
    .refine((value) => /[a-zA-Z]/.test(value) && /[0-9]/.test(value), {
      message: "Include at least one letter and one number",
    }),
});

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const ip = clientIp(req);
  const limited = await rateLimit({ key: `register:${ip}`, ...limits.register });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many sign-up attempts from this network. Try again later.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = registerSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid sign-up details");
  }

  const { displayName, email, password } = parsed.data;

  try {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return apiError("conflict", "An account with that email already exists. Try logging in.");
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

    const token = await createSession(created.id, describeDevice(req.headers.get("user-agent")));
    const response = NextResponse.json({ user: created }, { status: 201 });
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch (error) {
    console.error("[auth/register] failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not create your account right now. Please try again.");
  }
}
