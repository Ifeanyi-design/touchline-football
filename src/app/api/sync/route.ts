import { NextResponse } from "next/server";
import { syncFootballData } from "@/lib/football-api/sync";

export async function POST() {
  try {
    const summary = await syncFootballData();
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Failed to sync football data",
      },
      { status: 500 }
    );
  }
}
