import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { PaymentType } from "@/generated/prisma/enums";
import { created, handleApiError, ok, readJsonBody, readPagination } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { serializeSale } from "@/lib/serializers";
import { createSale, SALE_INCLUDE } from "@/lib/services/sales";
import { saleCreateSchema } from "@/lib/validators";

/**
 * GET /api/sales
 * Query: from, to (ISO sana), paymentType, customerId, userId, page, limit
 *
 * CASHIER faqat O'Z cheklarini ko'radi: `userId` parametri e'tiborga
 * olinmaydi va sessiyadagi xodim bilan almashtiriladi.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();

    const { searchParams } = new URL(request.url);
    const { page, limit, skip, take } = readPagination(searchParams, {
      defaultLimit: 30,
    });

    const where: Prisma.SaleWhereInput = {};

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      };
    }

    const paymentType = searchParams.get("paymentType");
    if (paymentType && paymentType in PaymentType) {
      where.paymentType = PaymentType[paymentType as keyof typeof PaymentType];
    }

    const customerId = searchParams.get("customerId");
    if (customerId) {
      where.customerId = customerId;
    }

    // Smena yopish uchun: bitta kassirning cheklari.
    // Kassir uchun bu tanlov emas, majburiy cheklov.
    if (user.role === "CASHIER") {
      where.userId = user.id;
    } else {
      const userId = searchParams.get("userId");
      if (userId) where.userId = userId;
    }

    const [rows, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: SALE_INCLUDE,
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.sale.count({ where }),
    ]);

    return ok({
      data: rows.map(serializeSale),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/sales — kassadagi sotuv.
 *
 * Hammasi bitta DB tranzaksiyasi ichida: Sale + SaleItem, stockQty kamayishi,
 * StockMovement ("SALE") va kerak bo'lsa qarz yozuvlari.
 *
 * Kassir sessiyadan olinadi: so'rov tanasidagi `userId` e'tiborga olinmaydi.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();

    const body = await readJsonBody(request);
    const input = saleCreateSchema.parse(body);

    const sale = await createSale(input, { userId: user.id });

    return created(serializeSale(sale));
  } catch (error) {
    return handleApiError(error);
  }
}
