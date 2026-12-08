import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { created, handleApiError, ok, readJsonBody, readPagination } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { serializeCustomer } from "@/lib/serializers";
import { customerCreateSchema } from "@/lib/validators";

/**
 * GET /api/customers
 * Query: q (ism yoki telefon), withDebt=true, page, limit
 */
export async function GET(request: NextRequest) {
  try {
    await requireUser();

    const { searchParams } = new URL(request.url);
    const { page, limit, skip, take } = readPagination(searchParams);

    const where: Prisma.CustomerWhereInput = {};

    const q = searchParams.get("q")?.trim();
    if (q) {
      where.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ];
    }

    if (searchParams.get("withDebt") === "true") {
      where.totalDebt = { gt: 0 };
    }

    if (searchParams.get("active") !== "all") {
      where.isActive = true;
    }

    const [rows, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        // Oxirgi qarz harakati sanasi - ro'yxatdagi ustun uchun.
        include: {
          debtTransactions: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { createdAt: true },
          },
        },
        orderBy: [{ totalDebt: "desc" }, { fullName: "asc" }],
        skip,
        take,
      }),
      prisma.customer.count({ where }),
    ]);

    return ok({
      data: rows.map(serializeCustomer),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** POST /api/customers */
export async function POST(request: NextRequest) {
  try {
    await requireUser();

    const body = await readJsonBody(request);
    const input = customerCreateSchema.parse(body);

    const customer = await prisma.customer.create({
      data: {
        fullName: input.fullName,
        phone: input.phone,
        notes: input.notes ?? null,
        isActive: input.isActive,
      },
    });

    return created(serializeCustomer(customer));
  } catch (error) {
    return handleApiError(error);
  }
}
