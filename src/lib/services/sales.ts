import type { Prisma } from "@/generated/prisma/client";
import {
  DebtTransactionType,
  MovementType,
  PaymentType,
} from "@/generated/prisma/enums";
import {
  ApiError,
  badRequest,
  insufficientStock,
  notFound,
} from "@/lib/api-errors";
import { money, multiply, sum, ZERO } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { SaleCreateInput } from "@/lib/validators";

import { getOrCreateSettings } from "./settings";

const SALE_INCLUDE = {
  items: {
    include: {
      product: { select: { name: true, barcode: true, unitType: true } },
    },
  },
  customer: { select: { id: true, fullName: true, phone: true } },
  // `pinCode` ataylab tanlanmaydi — PIN hech qachon javobga chiqmasligi kerak.
  user: { select: { id: true, name: true, role: true } },
  returns: {
    include: { items: true, user: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.SaleInclude;

type PaymentSplit = {
  paidCash: Prisma.Decimal;
  paidCard: Prisma.Decimal;
  paidDebt: Prisma.Decimal;
};

/**
 * To'lov turiga qarab naqd / karta / qarz taqsimotini aniqlaydi.
 * MIXED dan boshqa turlarda butun summa shu turga yoziladi.
 */
function resolvePaymentSplit(
  input: SaleCreateInput,
  finalAmount: Prisma.Decimal,
): PaymentSplit {
  switch (input.paymentType) {
    case PaymentType.CASH:
      return { paidCash: finalAmount, paidCard: ZERO, paidDebt: ZERO };
    case PaymentType.CARD:
      return { paidCash: ZERO, paidCard: finalAmount, paidDebt: ZERO };
    case PaymentType.DEBT:
      return { paidCash: ZERO, paidCard: ZERO, paidDebt: finalAmount };
    case PaymentType.MIXED: {
      const split: PaymentSplit = {
        paidCash: money(input.paidCash ?? 0),
        paidCard: money(input.paidCard ?? 0),
        paidDebt: money(input.paidDebt ?? 0),
      };

      const paidTotal = sum([split.paidCash, split.paidCard, split.paidDebt]);
      if (!paidTotal.equals(finalAmount)) {
        throw badRequest(
          `MIXED to'lov taqsimoti summaga teng emas: ${paidTotal.toFixed(2)} ≠ ${finalAmount.toFixed(2)}`,
          {
            paidTotal: paidTotal.toFixed(2),
            finalAmount: finalAmount.toFixed(2),
          },
        );
      }

      return split;
    }
    default: {
      const exhaustive: never = input.paymentType;
      throw badRequest(`Noma'lum to'lov turi: ${String(exhaustive)}`);
    }
  }
}

/**
 * Sotuvni qat'iy bitta DB tranzaksiyasi ichida bajaradi:
 *   1. Tovarlar va sozlamalar o'qiladi, narx/tannarx/foyda hisoblanadi;
 *   2. `Product.stockQty` shartli (race-safe) kamaytiriladi;
 *   3. `Sale` + `SaleItem` yaratiladi;
 *   4. Har bir tovar uchun `StockMovement` ("SALE", manfiy miqdor) yoziladi;
 *   5. Qarz qismi bo'lsa — `Customer.totalDebt` oshiriladi va
 *      `DebtTransaction` ("DEBT_ADDED") yoziladi.
 *
 * Istalgan qadamda xato chiqsa — hammasi to'liq rollback bo'ladi.
 */
/**
 * @param context.userId Sotuvni bajargan kassir. Bu qiymat SESSIYADAN keladi
 *   (`requireUser()`), so'rov tanasidan EMAS — aks holda bir kassir
 *   boshqasining nomidan chek yozishi mumkin bo'lardi. Chaqiruvchi xodimni
 *   allaqachon tekshirgan deb hisoblanadi, shuning uchun tranzaksiya ichida
 *   qayta so'rov yuborilmaydi (baza FK cheklovi oxirgi himoya bo'lib qoladi).
 */
export async function createSale(
  input: SaleCreateInput,
  context: { userId: string },
) {
  // Sozlamalar tranzaksiyadan TASHQARIDA o'qiladi. Ilgari bu `upsert`
  // tranzaksiya ichida edi va har bir sotuv bitta `store_settings` qatorini
  // qulflab, parallel sotuvlarni bir-biriga kutdirardi.
  const settings = await getOrCreateSettings();

  return prisma.$transaction(
    async (tx) => {
      const productIds = input.items.map((item) => item.productId);

      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });
      const productById = new Map(
        products.map((product) => [product.id, product]),
      );

      const missingIds = productIds.filter((id) => !productById.has(id));
      if (missingIds.length > 0) {
        throw notFound(`Tovar topilmadi: ${missingIds.join(", ")}`);
      }

      const inactive = products.filter((product) => !product.isActive);
      if (inactive.length > 0) {
        throw badRequest(
          `Faol bo'lmagan tovarni sotish mumkin emas: ${inactive
            .map((product) => product.name)
            .join(", ")}`,
        );
      }

      // --- Hisob-kitob ---------------------------------------------------
      const itemRows = input.items.map((item) => {
        const product = productById.get(item.productId)!;
        const unitPrice = money(item.unitPrice ?? product.sellPrice);
        const unitCost = money(product.costPrice);

        return {
          productId: product.id,
          quantity: item.quantity,
          unitPrice,
          unitCost,
          subtotal: multiply(unitPrice, item.quantity),
        };
      });

      const totalAmount = sum(itemRows.map((row) => row.subtotal));
      const discount = money(input.discount);

      if (discount.greaterThan(totalAmount)) {
        throw badRequest(
          `Chegirma umumiy summadan katta: ${discount.toFixed(2)} > ${totalAmount.toFixed(2)}`,
        );
      }

      const finalAmount = money(totalAmount.minus(discount));
      const grossProfit = sum(
        itemRows.map((row) =>
          money(row.unitPrice.minus(row.unitCost)).times(row.quantity),
        ),
      );
      const totalProfit = money(grossProfit.minus(discount));

      const split = resolvePaymentSplit(input, finalAmount);

      // --- Qarz uchun mijoz tekshiruvi -----------------------------------
      if (split.paidDebt.greaterThan(0)) {
        if (!input.customerId) {
          throw badRequest(
            "Qarz qismi bor sotuvda customerId ko'rsatilishi shart",
          );
        }

        const customer = await tx.customer.findUnique({
          where: { id: input.customerId },
          select: { id: true, isActive: true },
        });

        if (!customer) {
          throw notFound(`Mijoz topilmadi: ${input.customerId}`);
        }
        if (!customer.isActive) {
          throw badRequest("Faol bo'lmagan mijozga qarz yozib bo'lmaydi");
        }
      }

      // --- Ombordan chiqim (shartli update bilan poyga xavfsiz) ----------
      for (const row of itemRows) {
        if (settings.allowNegativeStock) {
          await tx.product.update({
            where: { id: row.productId },
            data: { stockQty: { decrement: row.quantity } },
          });
          continue;
        }

        const updated = await tx.product.updateMany({
          where: { id: row.productId, stockQty: { gte: row.quantity } },
          data: { stockQty: { decrement: row.quantity } },
        });

        if (updated.count === 0) {
          const product = productById.get(row.productId)!;
          throw insufficientStock({
            productId: product.id,
            name: product.name,
            available: product.stockQty,
            requested: row.quantity,
          });
        }
      }

      // --- Sotuv va pozitsiyalar -----------------------------------------
      const sale = await tx.sale.create({
        data: {
          totalAmount,
          discount,
          finalAmount,
          totalProfit,
          paymentType: input.paymentType,
          paidCash: split.paidCash,
          paidCard: split.paidCard,
          paidDebt: split.paidDebt,
          customerId: input.customerId ?? null,
          userId: context.userId,
          note: input.note ?? null,
          items: { create: itemRows },
        },
        include: SALE_INCLUDE,
      });

      // --- Ombor harakatlari ---------------------------------------------
      await tx.stockMovement.createMany({
        data: itemRows.map((row) => ({
          productId: row.productId,
          type: MovementType.SALE,
          quantity: -row.quantity,
          unitCost: row.unitCost,
          note: `Sotuv: chek #${sale.receiptNumber}`,
        })),
      });

      // --- Qarz ----------------------------------------------------------
      if (split.paidDebt.greaterThan(0) && input.customerId) {
        await tx.customer.update({
          where: { id: input.customerId },
          data: { totalDebt: { increment: split.paidDebt } },
        });

        await tx.debtTransaction.create({
          data: {
            customerId: input.customerId,
            saleId: sale.id,
            type: DebtTransactionType.DEBT_ADDED,
            amount: split.paidDebt,
            note: `Chek #${sale.receiptNumber} bo'yicha qarz`,
          },
        });
      }

      return sale;
    },
    // `maxWait` — puldan ulanish kutish vaqti (standart 2s uzoq baza uchun kam).
    { maxWait: 10_000, timeout: 20_000 },
  );
}

/** Mijozdan qarz to'lovini qabul qiladi (tranzaksiya ichida). */
export async function registerDebtPayment(params: {
  customerId: string;
  amount: Prisma.Decimal;
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    // Qaytarish ham shu qarzni kamaytiradi - tekshiruvdan oldin qulflaymiz.
    await tx.$queryRaw`SELECT id FROM customers WHERE id = ${params.customerId} FOR UPDATE`;

    const customer = await tx.customer.findUnique({
      where: { id: params.customerId },
    });

    if (!customer) {
      throw notFound(`Mijoz topilmadi: ${params.customerId}`);
    }

    const amount = money(params.amount);
    if (amount.greaterThan(customer.totalDebt)) {
      throw new ApiError(
        409,
        `To'lov qarzdan katta: ${amount.toFixed(2)} > ${money(customer.totalDebt).toFixed(2)}`,
        "PAYMENT_EXCEEDS_DEBT",
        { totalDebt: money(customer.totalDebt).toFixed(2) },
      );
    }

    const updatedCustomer = await tx.customer.update({
      where: { id: customer.id },
      data: { totalDebt: { decrement: amount } },
    });

    const transaction = await tx.debtTransaction.create({
      data: {
        customerId: customer.id,
        type: DebtTransactionType.PAYMENT,
        amount,
        note: params.note ?? null,
      },
    });

    return { customer: updatedCustomer, transaction };
  }, { maxWait: 10_000, timeout: 20_000 });
}

export { SALE_INCLUDE };
