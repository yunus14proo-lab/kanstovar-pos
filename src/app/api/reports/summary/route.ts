import type { NextRequest } from "next/server";

import { badRequest, handleApiError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { buildSalesSummary } from "@/lib/services/reports";

/** Sana oralig'ini o'qiydi. Berilmasa - oxirgi 24 soat. */
function readRange(searchParams: URLSearchParams) {
  const rawFrom = searchParams.get("from");
  const rawTo = searchParams.get("to");

  const to = rawTo ? new Date(rawTo) : new Date();
  const from = rawFrom
    ? new Date(rawFrom)
    : new Date(to.getTime() - 24 * 60 * 60 * 1000);

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw badRequest("Sana formati noto'g'ri (ISO kutilmoqda)");
  }
  if (from > to) {
    throw badRequest("Boshlanish sanasi tugash sanasidan keyin");
  }

  return { from, to };
}

/**
 * GET /api/reports/summary?from=&to=&userId=
 *
 * CASHIER faqat o'z smenasini ko'radi: `userId` parametri e'tiborga olinmaydi.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const { from, to } = readRange(searchParams);

    // Kassir uchun filtr majburiy, admin uchun ixtiyoriy.
    const cashierId =
      user.role === "CASHIER" ? user.id : searchParams.get("userId");

    const summary = await buildSalesSummary({
      from,
      to,
      cashierId,
      includeCashiers: user.role === "ADMIN",
    });

    return ok({
      range: { from: from.toISOString(), to: to.toISOString() },
      scope: {
        role: user.role,
        userId: cashierId,
        /** Kassir uchun filtr majburiy - interfeys buni ko'rsatadi. */
        locked: user.role === "CASHIER",
      },
      ...summary,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
