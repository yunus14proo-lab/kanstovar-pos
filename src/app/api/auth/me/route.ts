import { handleApiError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";

/**
 * GET /api/auth/me — joriy sessiyadagi xodim.
 * Sessiya yo'q yoki eskirgan bo'lsa 401 qaytadi.
 */
export async function GET() {
  try {
    const user = await requireUser();
    return ok({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
