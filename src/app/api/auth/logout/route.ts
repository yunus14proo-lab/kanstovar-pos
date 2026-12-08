import { handleApiError, ok } from "@/lib/api";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

/** POST /api/auth/logout — sessiya cookie'sini o'chiradi. */
export async function POST() {
  try {
    const response = ok({ ok: true });

    // maxAge 0 — brauzer cookie'ni darhol o'chiradi.
    response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
