import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { MovementType } from "@/generated/prisma/enums";
import { created, handleApiError, ok, readJsonBody, readPagination } from "@/lib/api";
import { requireAdmin, requireUser } from "@/lib/auth-guard";
import { generateUniqueInternalBarcode, normalizeBarcode } from "@/lib/barcode";
import { money } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serializers";
import { barcodeExists } from "@/lib/services/stock";
import { productCreateSchema } from "@/lib/validators";

/**
 * GET /api/products
 * Query: q, category, active=true|false|all, lowStock=true, page, limit
 */
export async function GET(request: NextRequest) {
  try {
    await requireUser();

    const { searchParams } = new URL(request.url);
    const { page, limit, skip, take } = readPagination(searchParams);

    const q = searchParams.get("q")?.trim();
    const category = searchParams.get("category")?.trim();
    const active = searchParams.get("active") ?? "true";
    const lowStockOnly = searchParams.get("lowStock") === "true";

    const where: Prisma.ProductWhereInput = {};

    if (active !== "all") {
      where.isActive = active !== "false";
    }
    if (category) {
      where.category = category;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { barcode: { startsWith: normalizeBarcode(q) } },
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: [{ name: "asc" }],
        skip,
        take,
      }),
      prisma.product.count({ where }),
    ]);

    const data = rows
      .map(serializeProduct)
      .filter((product) => (lowStockOnly ? product.isLowStock : true));

    return ok({
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/products
 * Shtrix-kod yuborilmasa — "200" prefiksli ichki EAN-13 generatsiya qilinadi.
 *
 * Boshlang'ich qoldiq (`stockQty > 0`) berilsa, tovar va unga mos
 * `StockMovement` ("PURCHASE") bitta tranzaksiya ichida yaratiladi — shunda
 * "qoldiq har doim ombor harakatlari yig'indisiga teng" qoidasi buzilmaydi.
 */
export async function POST(request: NextRequest) {
  try {
    // Yangi tovar va narx — do'kon iqtisodiyotiga ta'sir qiladi.
    await requireAdmin();

    const body = await readJsonBody(request);
    const input = productCreateSchema.parse(body);

    const barcode =
      input.barcode ?? (await generateUniqueInternalBarcode(barcodeExists));

    const costPrice = money(input.costPrice);

    const product = await prisma.$transaction(async (tx) => {
      const createdProduct = await tx.product.create({
        data: {
          name: input.name,
          barcode,
          category: input.category,
          costPrice,
          sellPrice: money(input.sellPrice),
          stockQty: input.stockQty,
          minStockAlert: input.minStockAlert,
          unitType: input.unitType,
          packSize: input.packSize,
          isActive: input.isActive,
        },
      });

      if (input.stockQty > 0) {
        await tx.stockMovement.create({
          data: {
            productId: createdProduct.id,
            type: MovementType.PURCHASE,
            quantity: input.stockQty,
            unitCost: costPrice,
            note: "Boshlang'ich qoldiq",
          },
        });
      }

      return createdProduct;
    });

    return created(serializeProduct(product));
  } catch (error) {
    return handleApiError(error);
  }
}
