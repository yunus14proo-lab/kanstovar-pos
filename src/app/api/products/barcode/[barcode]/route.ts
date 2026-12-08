import type { NextRequest } from "next/server";

import { handleApiError, notFound, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { isValidEan13, normalizeBarcode } from "@/lib/barcode";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serializers";

type Context = { params: Promise<{ barcode: string }> };

/**
 * GET /api/products/barcode/:barcode
 * Kassadagi skaner uchun — bitta tovarni shtrix-kod bo'yicha qaytaradi.
 */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    await requireUser();

    const { barcode } = await params;
    const code = normalizeBarcode(barcode);

    const product = await prisma.product.findUnique({
      where: { barcode: code },
    });

    if (!product) {
      throw notFound(`Bu shtrix-kod bilan tovar topilmadi: ${code}`);
    }

    return ok({
      ...serializeProduct(product),
      barcodeValid: isValidEan13(code),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
