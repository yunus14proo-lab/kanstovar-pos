import { timingSafeEqual } from "node:crypto";

import type { NextRequest } from "next/server";

import { ApiError, handleApiError, ok } from "@/lib/api";
import { IS_DEMO } from "@/lib/demo";
import {
  DemoResetRefused,
  resetDemoDatabase,
} from "@/lib/services/demo-reset";

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  // Uzunlik farq qilsa timingSafeEqual xato beradi.
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * GET /api/demo/reset - demo bazasini asl holiga qaytaradi.
 *
 * Har kecha Vercel Cron chaqiradi (vercel.json). Vercel `CRON_SECRET`
 * o'rnatilgan bo'lsa, so'rovga `Authorization: Bearer <CRON_SECRET>`
 * sarlavhasini o'zi qo'shadi.
 *
 * Demo bo'lmagan joyda (mijoz do'koni) 404 qaytaradi - endpoint borligini
 * ham bildirmaydi.
 */
export async function GET(request: NextRequest) {
  try {
    if (!IS_DEMO) {
      throw new ApiError(404, "Topilmadi", "NOT_FOUND");
    }

    const secret = process.env.CRON_SECRET;
    if (!secret || secret.length < 32) {
      throw new ApiError(
        503,
        "CRON_SECRET sozlanmagan (kamida 32 belgi)",
        "DEMO_RESET_DISABLED",
      );
    }

    const header = request.headers.get("authorization") ?? "";
    if (!safeEqual(header, `Bearer ${secret}`)) {
      throw new ApiError(401, "Ruxsat yo'q", "UNAUTHORIZED");
    }

    const summary = await resetDemoDatabase();
    console.log("[demo] baza asl holiga qaytarildi:", summary);

    return ok(summary);
  } catch (error) {
    if (error instanceof DemoResetRefused) {
      console.error("[demo] tozalash rad etildi:", error.message);
      return handleApiError(
        new ApiError(409, error.message, "DEMO_RESET_REFUSED"),
      );
    }
    return handleApiError(error);
  }
}
