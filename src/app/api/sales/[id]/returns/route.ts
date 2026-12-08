import type { NextRequest } from "next/server";

import { created, handleApiError, readJsonBody } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { serializeSale } from "@/lib/serializers";
import { createReturn } from "@/lib/services/returns";
import { returnCreateSchema } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/sales/:id/returns — chek bo'yicha qisman yoki to'liq qaytarish.
 * Body: { items: [{ saleItemId, quantity }], note? }
 *
 * CASHIER faqat o'z chekini qaytaradi, ADMIN - istalganini. Summa va pul
 * taqsimoti serverda hisoblanadi. Javob: yangilangan chek.
 */
export async function POST(request: NextRequest, { params }: Context) {
  try {
    const user = await requireUser();

    const { id } = await params;
    const input = returnCreateSchema.parse(await readJsonBody(request));

    const { returnId, sale } = await createReturn(id, input, {
      userId: user.id,
      ownSalesOnly: user.role === "CASHIER",
    });

    return created({ returnId, sale: serializeSale(sale) });
  } catch (error) {
    return handleApiError(error);
  }
}
