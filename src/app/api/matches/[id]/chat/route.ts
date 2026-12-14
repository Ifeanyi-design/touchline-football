import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const AVATAR_COLORS = ["#C8F23C", "#6FB7FF", "#FFC857", "#FF9C85", "#D3B8FF", "#9BE3C4"];

const chatSchema = z.object({
  message: z.string().trim().min(1, "Enter a message").max(280, "Message too long"),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.matchId, id))
    .orderBy(desc(chatMessages.createdAt))
    .limit(40);

  return NextResponse.json(
    { messages: rows.reverse() },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) {
    return apiError("unauthorized", "Create a free account or log in to send messages.");
  }
  if (user.status === "muted" || user.status === "suspended") {
    return apiError("forbidden", "Your account is currently muted from match chat.");
  }

  const limited = await rateLimit({ key: `chat:${user.id}`, ...limits.chat });
  if (!limited.ok) {
    return apiError("rate_limited", "You are sending messages too quickly.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const { id } = await context.params;

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = chatSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid message");
  }

  try {
    const [inserted] = await db
      .insert(chatMessages)
      .values({
        matchId: id,
        userId: user.id,
        authorName: user.displayName,
        authorInitials: user.initials.slice(0, 1).toUpperCase(),
        avatarColor: AVATAR_COLORS[user.id % AVATAR_COLORS.length],
        message: cleanText(parsed.data.message, 280),
      })
      .returning();

    return NextResponse.json({ message: inserted }, { status: 201 });
  } catch (error) {
    console.error("[chat] send failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "Message could not be sent. Please try again.");
  }
}
