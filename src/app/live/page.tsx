import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { LivePageClient } from "@/components/LivePageClient";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  const [liveRows, recentRows] = await Promise.all([
    db
      .select()
      .from(matches)
      .where(eq(matches.status, "live"))
      .orderBy(asc(matches.featuredRank))
      .limit(24),
    db
      .select()
      .from(matches)
      .where(eq(matches.status, "finished"))
      .orderBy(desc(matches.kickoffAt))
      .limit(10),
  ]);

  return <LivePageClient liveMatches={liveRows} scoresOnly={recentRows} />;
}
