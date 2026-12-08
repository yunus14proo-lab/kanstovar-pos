import type { NextRequest } from "next/server";

import { created, handleApiError, readJsonBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth-guard";
import { serializeProduct } from "@/lib/serializers";
import { receivePurchase } from "@/lib/services/stock";
import { purchaseCreateSchema } from "@/lib/validators";

/**
 * POST /api/stock/purchase — omborga kirim.
 * Tranzaksiya ichida: stockQty oshadi, costPrice yangilanadi
 * (AVERAGE / LAST) va StockMovement ("PURCHASE") yoziladi.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();

    const body = await readJsonBody(request);
    const input = purchaseCreateSchema.parse(body);

    const results = await receivePurchase(input);

    return created({
      costMode: input.costMode,
      items: results.map((result) => ({
        product: serializeProduct(result.product),
        quantity: result.movementQuantity,
        unitCost: result.unitCost,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
