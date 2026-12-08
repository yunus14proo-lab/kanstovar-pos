import type { NextRequest } from "next/server";

import { ApiError, handleApiError, ok, readJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { consumeAttempt, resetAttempts } from "@/lib/rate-limit";
import { serializeUser } from "@/lib/serializers";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sessionCookieOptions,
} from "@/lib/session";
import { pinLoginSchema } from "@/lib/validators";

/** 5 daqiqada ruxsat etilgan urinishlar soni. */
const MAX_ATTEMPTS = 20;
const WINDOW_MS = 5 * 60 * 1000;

function clientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
  return `login:${ip ?? "local"}`;
}

/**
 * POST /api/auth/login — PIN-kod bilan kirish.
 *
 * Muvaffaqiyatli bo'lsa, imzolangan httpOnly cookie o'rnatiladi. PIN javobda
 * ham, cookie'da ham qaytmaydi.
 */
export async function POST(request: NextRequest) {
  try {
    const key = clientKey(request);
    const limit = consumeAttempt(key, MAX_ATTEMPTS, WINDOW_MS);

    if (!limit.allowed) {
      throw new ApiError(
        429,
        `Juda ko'p urinish. ${limit.retryAfterSeconds} soniyadan keyin qayta urinib ko'ring.`,
        "TOO_MANY_ATTEMPTS",
        { retryAfterSeconds: limit.retryAfterSeconds },
      );
    }

    const body = await readJsonBody(request);
    const { pinCode } = pinLoginSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { pinCode } });

    // Xodim topilmasa ham, faol bo'lmasa ham bir xil xabar beriladi —
    // qaysi PIN-kodlar bandligini oshkor qilmaslik uchun.
    if (!user || !user.isActive) {
      throw new ApiError(401, "PIN-kod to'g'ri kelmadi", "INVALID_PIN");
    }

    resetAttempts(key);

    const { token, expiresAt } = createSessionToken(user.id);

    const response = ok({
      user: serializeUser(user),
      expiresAt: expiresAt.toISOString(),
    });

    response.cookies.set(
      SESSION_COOKIE,
      token,
      sessionCookieOptions(SESSION_TTL_SECONDS),
    );

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
