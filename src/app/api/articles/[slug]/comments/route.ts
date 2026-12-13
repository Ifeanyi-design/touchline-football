import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { articleComments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const commentSchema = z.object({
  body: z.string().trim().min(2, "Write a longer comment").max(500),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const comments = await db
    .select()
    .from(articleComments)
    .where(eq(articleComments.articleSlug, slug))
    .orderBy(desc(articleComments.createdAt));
  return NextResponse.json({ comments });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Create a free account or log in to comment." },
      { status: 401 }
    );
  }
  const { slug } = await context.params;
  const json = await req.json();
  const parsed = commentSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid comment" },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(articleComments)
    .values({
      articleSlug: slug,
      userId: user.id,
      authorName: user.displayName,
      body: parsed.data.body,
    })
    .returning();

  return NextResponse.json({ comment: created }, { status: 201 });
}
