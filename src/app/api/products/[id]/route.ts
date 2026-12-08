import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { handleApiError, notFound, ok, readJsonBody } from "@/lib/api";
import { requireAdmin, requireUser } from "@/lib/auth-guard";
import { money } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serializers";
import { productUpdateSchema } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

/** GET /api/products/:id */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    await requireUser();

    const { id } = await params;

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw notFound(`Tovar topilmadi: ${id}`);
    }

    return ok(serializeProduct(product));
  } catch (error) {
    return handleApiError(error);
  }
}

/** PATCH /api/products/:id */
export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    // Narx o'zgartirish faqat ADMIN uchun.
    await requireAdmin();

    const { id } = await params;
    const body = await readJsonBody(request);
    const input = productUpdateSchema.parse(body);

    const data: Prisma.ProductUpdateInput = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.barcode !== undefined) data.barcode = input.barcode;
    if (input.category !== undefined) data.category = input.category;
    if (input.costPrice !== undefined) data.costPrice = money(input.costPrice);
    if (input.sellPrice !== undefined) data.sellPrice = money(input.sellPrice);
    if (input.minStockAlert !== undefined) {
      data.minStockAlert = input.minStockAlert;
    }
    if (input.unitType !== undefined) data.unitType = input.unitType;
    if (input.packSize !== undefined) data.packSize = input.packSize;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    // Diqqat: `stockQty` bu yerda o'zgartirilmaydi — qoldiq faqat
    // /api/stock/purchase, /api/stock/adjust va sotuv orqali o'zgaradi,
    // shunda har bir o'zgarish StockMovement bilan hujjatlashtiriladi.

    const product = await prisma.product.update({ where: { id }, data });

    return ok(serializeProduct(product));
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * DELETE /api/products/:id
 * Tovar o'chirilmaydi — `isActive = false` qilinadi (sotuv tarixi saqlanadi).
 */
export async function DELETE(_request: NextRequest, { params }: Context) {
  try {
    await requireAdmin();

    const { id } = await params;

    const product = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    return ok(serializeProduct(product));
  } catch (error) {
    return handleApiError(error);
  }
}
