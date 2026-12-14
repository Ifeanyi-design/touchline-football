import { getCurrentUser, isStaff, type SessionUser } from "@/lib/auth";
import { apiError } from "@/lib/http";

export type StaffCheck =
  | { ok: true; user: SessionUser }
  | { ok: false; response: ReturnType<typeof apiError> };

/**
 * Single place to answer "is this request from staff?". Previously the same
 * inline `user.role !== "admin"` check was copy-pasted into nine files, which is
 * exactly the kind of duplication that eventually misses one.
 */
export async function requireStaff(): Promise<StaffCheck> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, response: apiError("unauthorized", "Sign in to continue.") };
  if (!isStaff(user)) {
    return { ok: false, response: apiError("forbidden", "Staff access required.") };
  }
  return { ok: true, user };
}
