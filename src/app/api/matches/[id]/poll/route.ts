import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { pollVotes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const voteSchema = z.object({
  choice: z.enum(["home", "draw", "away"]),
});

async function computePoll(matchId: string) {
  const votes = await db
    .select()
    .from(pollVotes)
    .where(eq(pollVotes.matchId, matchId));
  const tally = { home: 0, draw: 0, away: 0 };
  for (const v of votes) {
    if (v.choice === "home" || v.choice === "draw" || v.choice === "away") {
      tally[v.choice]++;
    }
  }
  const total = tally.home + tally.draw + tally.away;
  return {
    ...tally,
    total,
    homePct: total ? Math.round((tally.home / total) * 100) : 50,
    drawPct: total ? Math.round((tally.draw / total) * 100) : 25,
    awayPct: total ? Math.round((tally.away / total) * 100) : 25,
  };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const poll = await computePoll(id);
  return NextResponse.json({ poll });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const parsed = voteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid poll choice" }, { status: 400 });
  }

  const user = await getCurrentUser();
  const cookieStore = await cookies();
  let voterCookie = cookieStore.get("touchline_voter")?.value;
  let shouldSetCookie = false;
  if (!voterCookie && !user) {
    voterCookie = randomUUID();
    shouldSetCookie = true;
  }

  const voterKey = user ? `user:${user.id}` : `guest:${voterCookie}`;

  await db
    .insert(pollVotes)
    .values({
      matchId: id,
      voterKey,
      choice: parsed.data.choice,
    })
    .onConflictDoUpdate({
      target: [pollVotes.matchId, pollVotes.voterKey],
      set: { choice: parsed.data.choice },
    });

  const poll = await computePoll(id);
  const res = NextResponse.json({ poll, userChoice: parsed.data.choice });
  if (shouldSetCookie && voterCookie) {
    res.cookies.set("touchline_voter", voterCookie, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
  }
  return res;
}
