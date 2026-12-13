import { notFound } from "next/navigation";
import { desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { ReplayClient } from "@/components/ReplayClient";

export const dynamic = "force-dynamic";

export default async function ReplayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [[video], upNext] = await Promise.all([
    db.select().from(videos).where(eq(videos.slug, slug)).limit(1),
    db
      .select()
      .from(videos)
      .where(ne(videos.slug, slug))
      .orderBy(desc(videos.createdAt))
      .limit(5),
  ]);

  if (!video) notFound();

  return <ReplayClient video={video} upNext={upNext} />;
}
