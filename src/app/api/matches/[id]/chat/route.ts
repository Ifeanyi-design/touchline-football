import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const AVATAR_COLORS = [
  "#C8F23C",
  "#6FB7FF",
  "#FFC857",
  "#FF9C85",
  "#D3B8FF",
  "#9BE3C4",
];

const chatSchema = z.object({
  message: z.string().trim().min(1, "Enter a message").max(280, "Message too long"),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.matchId, id))
    .orderBy(desc(chatMessages.createdAt))
    .limit(40);
  return NextResponse.json({ messages: rows.reverse() });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Create a free account or log in to send messages." },
      { status: 401 }
    );
  }
  if (user.status === "muted" || user.status === "suspended") {
    return NextResponse.json(
      { error: "Your account is currently muted from match chat." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message" },
      { status: 400 }
    );
  }

  const color = AVATAR_COLORS[user.id % AVATAR_COLORS.length];
  const [inserted] = await db
    .insert(chatMessages)
    .values({
      matchId: id,
      userId: user.id,
      authorName: user.displayName,
      authorInitials: user.initials.slice(0, 1).toUpperCase(),
      avatarColor: color,
      message: parsed.data.message,
    })
    .returning();

  return NextResponse.json({ message: inserted }, { status: 201 });
}
