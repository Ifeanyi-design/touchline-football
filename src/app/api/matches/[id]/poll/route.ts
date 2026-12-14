import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { pollVotes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const voteSchema = z.object({
  choice: z.enum(["home", "draw", "away"]),
});

async function computePoll(matchId: string) {
  // Aggregated in the database rather than pulling every row into the function.
  const [row] = await db
    .select({
      home: sql<number>`count(*) filter (where ${pollVotes.choice} = 'home')`,
      draw: sql<number>`count(*) filter (where ${pollVotes.choice} = 'draw')`,
      away: sql<number>`count(*) filter (where ${pollVotes.choice} = 'away')`,
    })
    .from(pollVotes)
    .where(eq(pollVotes.matchId, matchId));

  const home = Number(row?.home ?? 0);
  const draw = Number(row?.draw ?? 0);
  const away = Number(row?.away ?? 0);
  const total = home + draw + away;

  return {
    home,
    draw,
    away,
    total,
    // With no votes there is no distribution to show — reporting 50/25/25
    // invented an opinion the crowd had not expressed.
    homePct: total ? Math.round((home / total) * 100) : 0,
    drawPct: total ? Math.round((draw / total) * 100) : 0,
    awayPct: total ? Math.round((away / total) * 100) : 0,
  };
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return NextResponse.json(
    { poll: await computePoll(id) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const limited = await rateLimit({ key: `poll:${clientIp(req)}`, ...limits.poll });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many votes. Try again in a minute.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = voteSchema.safeParse(body.data);
  if (!parsed.success) return apiError("bad_request", "Invalid poll choice");

  const { id } = await context.params;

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
    .values({ matchId: id, voterKey, choice: parsed.data.choice })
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
