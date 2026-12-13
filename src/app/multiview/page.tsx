import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { MultiviewClient } from "@/components/MultiviewClient";

export const dynamic = "force-dynamic";

export default async function MultiviewPage() {
  const liveRows = await db
    .select()
    .from(matches)
    .where(eq(matches.status, "live"))
    .orderBy(asc(matches.featuredRank))
    .limit(8);

  return <MultiviewClient matches={liveRows} />;
}
