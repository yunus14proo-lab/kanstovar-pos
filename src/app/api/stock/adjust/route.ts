import type { NextRequest } from "next/server";

import { created, handleApiError, readJsonBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth-guard";
import { serializeProduct, serializeStockMovement } from "@/lib/serializers";
import { adjustStock } from "@/lib/services/stock";
import { stockAdjustSchema } from "@/lib/validators";

/**
 * POST /api/stock/adjust — qo'lda korrektirovka (ADJUSTMENT) yoki
 * tovar qaytarish (RETURN). `quantity` musbat yoki manfiy bo'ladi.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();

    const body = await readJsonBody(request);
    const input = stockAdjustSchema.parse(body);

    const { product, movement } = await adjustStock(input);

    return created({
      product: serializeProduct(product),
      movement: serializeStockMovement(movement),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
