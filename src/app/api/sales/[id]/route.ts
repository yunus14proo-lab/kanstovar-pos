import type { NextRequest } from "next/server";

import { handleApiError, notFound, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { serializeSale } from "@/lib/serializers";
import { SALE_INCLUDE } from "@/lib/services/sales";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/sales/:id
 * `id` o'rniga chek raqamini ham berish mumkin (masalan, "1024").
 */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    const user = await requireUser();

    const { id } = await params;
    const receiptNumber = /^\d+$/.test(id) ? Number(id) : null;

    const sale = await prisma.sale.findFirst({
      where:
        receiptNumber === null ? { id } : { OR: [{ id }, { receiptNumber }] },
      include: SALE_INCLUDE,
    });

    // Kassirga begona chek "mavjud emas" deb ko'rsatiladi: 403 bersak,
    // chek raqami bor-yo'qligini bilib olish mumkin bo'lardi.
    if (!sale || (user.role === "CASHIER" && sale.userId !== user.id)) {
      throw notFound(`Sotuv topilmadi: ${id}`);
    }

    return ok(serializeSale(sale));
  } catch (error) {
    return handleApiError(error);
  }
}
