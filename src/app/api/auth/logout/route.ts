import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deleteSession, getCurrentUser, revokeOtherSessions, SESSION_COOKIE_NAME } from "@/lib/auth";
import { apiError, isSameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const everywhere = new URL(req.url).searchParams.get("scope") === "all";

  if (everywhere) {
    const user = await getCurrentUser();
    if (user) await revokeOtherSessions(user.id);
  } else if (token) {
    await deleteSession(token);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
