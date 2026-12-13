import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages, matches, pollVotes } from "@/db/schema";
import { getMatchDetail } from "@/lib/football-api/sportscore";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const [match] = await db
      .select()
      .from(matches)
      .where(eq(matches.id, id))
      .limit(1);

    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    let detail = match.detailJson;
    if (!detail) {
      const fetched = await getMatchDetail(id);
      if (fetched) {
        detail = fetched as unknown as Record<string, unknown>;
        await db
          .update(matches)
          .set({
            detailJson: detail,
            venue: fetched.venue ?? match.venue,
            referee: fetched.referee ?? match.referee,
            round: fetched.round ?? match.round,
          })
          .where(eq(matches.id, id));
      }
    }

    const [chat, votes] = await Promise.all([
      db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.matchId, id))
        .orderBy(desc(chatMessages.createdAt))
        .limit(30),
      db.select().from(pollVotes).where(eq(pollVotes.matchId, id)),
    ]);

    const tally = { home: 0, draw: 0, away: 0 };
    for (const v of votes) {
      if (v.choice === "home" || v.choice === "draw" || v.choice === "away") {
        tally[v.choice]++;
      }
    }
    const totalVotes = tally.home + tally.draw + tally.away;

    return NextResponse.json({
      match,
      detail,
      chat: chat.reverse(),
      poll: {
        ...tally,
        total: totalVotes,
        homePct: totalVotes ? Math.round((tally.home / totalVotes) * 100) : 52,
        drawPct: totalVotes ? Math.round((tally.draw / totalVotes) * 100) : 24,
        awayPct: totalVotes ? Math.round((tally.away / totalVotes) * 100) : 24,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load match" },
      { status: 500 }
    );
  }
}
