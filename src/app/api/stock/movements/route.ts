import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { MovementType } from "@/generated/prisma/enums";
import { handleApiError, ok, readPagination } from "@/lib/api";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { serializeStockMovement } from "@/lib/serializers";

/**
 * GET /api/stock/movements
 * Query: productId, type, from, to, page, limit
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const { page, limit, skip, take } = readPagination(searchParams);

    const where: Prisma.StockMovementWhereInput = {};

    const productId = searchParams.get("productId");
    if (productId) {
      where.productId = productId;
    }

    const type = searchParams.get("type");
    if (type && type in MovementType) {
      where.type = MovementType[type as keyof typeof MovementType];
    }

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }

    const [rows, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        include: { product: { select: { name: true, barcode: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.stockMovement.count({ where }),
    ]);

    return ok({
      data: rows.map(serializeStockMovement),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
