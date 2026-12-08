import type { NextRequest } from "next/server";

import { created, handleApiError, readJsonBody } from "@/lib/api";
import { requireUser } from "@/lib/auth-guard";
import { money } from "@/lib/money";
import { serializeCustomer, serializeDebtTransaction } from "@/lib/serializers";
import { registerDebtPayment } from "@/lib/services/sales";
import { debtPaymentSchema } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/customers/:id/payments — mijozdan qarz to'lovini qabul qilish.
 * Tranzaksiya ichida: Customer.totalDebt kamayadi va
 * DebtTransaction ("PAYMENT") yoziladi.
 */
export async function POST(request: NextRequest, { params }: Context) {
  try {
    await requireUser();

    const { id } = await params;
    const body = await readJsonBody(request);
    const input = debtPaymentSchema.parse(body);

    const { customer, transaction } = await registerDebtPayment({
      customerId: id,
      amount: money(input.amount),
      note: input.note,
    });

    return created({
      customer: serializeCustomer(customer),
      transaction: serializeDebtTransaction(transaction),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
