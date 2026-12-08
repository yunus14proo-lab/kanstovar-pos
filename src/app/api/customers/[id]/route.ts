import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { handleApiError, notFound, ok, readJsonBody } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  serializeCustomer,
  serializeDebtTransaction,
  serializeSale,
} from "@/lib/serializers";
import { customerUpdateSchema } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

/** GET /api/customers/:id — mijoz + oxirgi qarz tarixi va sotuvlari. */
export async function GET(_request: NextRequest, { params }: Context) {
  try {
    await requireUser();

    const { id } = await params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        debtTransactions: {
          orderBy: { createdAt: "desc" },
          take: 50,
          // Qarz qaysi chekdan kelgani ko'rinishi uchun.
          include: { sale: { select: { receiptNumber: true } } },
        },
        sales: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });

    if (!customer) {
      throw notFound(`Mijoz topilmadi: ${id}`);
    }

    return ok({
      ...serializeCustomer(customer),
      debtTransactions: customer.debtTransactions.map(serializeDebtTransaction),
      sales: customer.sales.map((sale) => serializeSale(sale)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** PATCH /api/customers/:id — `totalDebt` bu yerda o'zgartirilmaydi. */
export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    await requireUser();

    const { id } = await params;
    const body = await readJsonBody(request);
    const input = customerUpdateSchema.parse(body);

    const data: Prisma.CustomerUpdateInput = {};
    if (input.fullName !== undefined) data.fullName = input.fullName;
    if (input.phone !== undefined) data.phone = input.phone;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    const customer = await prisma.customer.update({ where: { id }, data });

    return ok(serializeCustomer(customer));
  } catch (error) {
    return handleApiError(error);
  }
}
