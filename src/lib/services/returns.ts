import type { Prisma } from "@/generated/prisma/client";
import { DebtTransactionType, MovementType } from "@/generated/prisma/enums";
import { badRequest, conflict, notFound } from "@/lib/api-errors";
import { money, multiply, sum, ZERO } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { ReturnCreateInput } from "@/lib/validators";

import { SALE_INCLUDE } from "./sales";

const min = (a: Prisma.Decimal, b: Prisma.Decimal) => (a.lessThan(b) ? a : b);
const max0 = (value: Prisma.Decimal) => (value.greaterThan(0) ? value : ZERO);

/**
 * Chek bo'yicha qisman yoki to'liq qaytarish. Hammasi BITTA tranzaksiyada:
 *   1. chek qulflanadi (ikki kassir bir tovarni ikki marta qaytara olmaydi);
 *   2. `Product.stockQty` oshiriladi va `StockMovement` ("RETURN") yoziladi;
 *   3. `Return` + `ReturnItem` yaratiladi;
 *   4. qarzga sotilgan qism bo'lsa, `Customer.totalDebt` kamaytiriladi.
 *
 * Asl chek o'zgartirilmaydi: o'tgan kunlar hisoboti o'zgarib qolmasin.
 *
 * SUMMA: chek chegirmasi tovarlarga mutanosib taqsimlanadi. Qaytarilgan
 * qiymat "shu paytgacha jami qaytishi kerak" minus "oldin qaytarilgan"
 * ko'rinishida hisoblanadi - shuning uchun bo'lib-bo'lib qaytarilsa ham
 * yig'indi chek summasiga tiyingacha teng chiqadi.
 *
 * PUL: avval chekning qarz qismi (mijozning hozirgi qarzidan oshmasdan),
 * keyin naqd, keyin karta. Mijoz qarzni allaqachon to'lagan bo'lsa,
 * ortib qolgan summa naqd qaytariladi.
 */
export async function createReturn(
  saleId: string,
  input: ReturnCreateInput,
  context: { userId: string; ownSalesOnly: boolean },
) {
  return prisma.$transaction(
    async (tx) => {
      // Shu chek bo'yicha parallel qaytarishlar navbatga turadi.
      await tx.$queryRaw`SELECT id FROM sales WHERE id = ${saleId} FOR UPDATE`;

      const sale = await tx.sale.findUnique({
        where: { id: saleId },
        include: { items: true, returns: { include: { items: true } } },
      });

      // Kassirga begona chek "mavjud emas" deb ko'rsatiladi.
      if (!sale || (context.ownSalesOnly && sale.userId !== context.userId)) {
        throw notFound(`Sotuv topilmadi: ${saleId}`);
      }

      const returnedQty = new Map<string, number>();
      for (const previous of sale.returns) {
        for (const item of previous.items) {
          returnedQty.set(
            item.saleItemId,
            (returnedQty.get(item.saleItemId) ?? 0) + item.quantity,
          );
        }
      }

      const saleItemById = new Map(sale.items.map((item) => [item.id, item]));

      const lines = input.items.map((requested) => {
        const saleItem = saleItemById.get(requested.saleItemId);
        if (!saleItem) {
          throw badRequest("Bu tovar shu chekda yo'q");
        }

        const available =
          saleItem.quantity - (returnedQty.get(saleItem.id) ?? 0);
        if (requested.quantity > available) {
          throw conflict(
            available === 0
              ? "Bu tovar allaqachon to'liq qaytarilgan"
              : `Ko'pi bilan ${available} dona qaytarish mumkin`,
            { saleItemId: saleItem.id, available },
          );
        }

        return { saleItem, quantity: requested.quantity };
      });

      // --- Summa ---------------------------------------------------------
      /** Narx bo'yicha `gross` qaytganda jami qancha pul qaytishi kerak. */
      const refundFor = (gross: Prisma.Decimal) =>
        sale.totalAmount.isZero()
          ? ZERO
          : money(sale.finalAmount.times(gross).dividedBy(sale.totalAmount));

      let gross = sum(
        sale.items.map((item) =>
          multiply(item.unitPrice, returnedQty.get(item.id) ?? 0),
        ),
      );

      const itemRows = lines.map(({ saleItem, quantity }) => {
        const before = refundFor(gross);
        gross = gross.plus(multiply(saleItem.unitPrice, quantity));

        return {
          saleItemId: saleItem.id,
          productId: saleItem.productId,
          quantity,
          amount: refundFor(gross).minus(before),
          unitCost: saleItem.unitCost,
        };
      });

      const totalAmount = sum(itemRows.map((row) => row.amount));
      const totalCost = sum(
        itemRows.map((row) => multiply(row.unitCost, row.quantity)),
      );
      const totalProfit = money(totalAmount.minus(totalCost));

      // --- Ombor ---------------------------------------------------------
      // Tovarlar mijozdan OLDIN yangilanadi - sotuvdagi tartib bilan bir xil,
      // shunda ikki tranzaksiya bir-birini qulflab qo'ymaydi.
      for (const row of itemRows) {
        await tx.product.update({
          where: { id: row.productId },
          data: { stockQty: { increment: row.quantity } },
        });
      }

      // --- Pul taqsimoti -------------------------------------------------
      const remainingOf = (
        paid: Prisma.Decimal,
        key: "refundCash" | "refundCard" | "refundDebt",
      ) => max0(paid.minus(sum(sale.returns.map((entry) => entry[key]))));

      let refundDebt = ZERO;
      const saleDebtLeft = remainingOf(sale.paidDebt, "refundDebt");

      if (saleDebtLeft.greaterThan(0) && sale.customerId) {
        await tx.$queryRaw`SELECT id FROM customers WHERE id = ${sale.customerId} FOR UPDATE`;
        const customer = await tx.customer.findUnique({
          where: { id: sale.customerId },
          select: { totalDebt: true },
        });
        refundDebt = min(
          totalAmount,
          min(saleDebtLeft, max0(customer?.totalDebt ?? ZERO)),
        );
      }

      let rest = totalAmount.minus(refundDebt);
      const cashFirst = min(rest, remainingOf(sale.paidCash, "refundCash"));
      rest = rest.minus(cashFirst);
      const refundCard = min(rest, remainingOf(sale.paidCard, "refundCard"));
      // Qolgani - mijoz qarzni allaqachon to'lagan holat: naqd qaytariladi.
      const refundCash = cashFirst.plus(rest.minus(refundCard));

      // --- Yozuvlar ------------------------------------------------------
      const created = await tx.return.create({
        data: {
          saleId: sale.id,
          userId: context.userId,
          totalAmount,
          refundCash,
          refundCard,
          refundDebt,
          totalProfit,
          note: input.note ?? null,
          items: { create: itemRows },
        },
      });

      const label = `chek #${sale.receiptNumber}, vozvrat #${created.returnNumber}`;

      await tx.stockMovement.createMany({
        data: itemRows.map((row) => ({
          productId: row.productId,
          type: MovementType.RETURN,
          quantity: row.quantity,
          unitCost: row.unitCost,
          note: `Qaytarish: ${label}`,
        })),
      });

      if (refundDebt.greaterThan(0) && sale.customerId) {
        await tx.customer.update({
          where: { id: sale.customerId },
          data: { totalDebt: { decrement: refundDebt } },
        });

        await tx.debtTransaction.create({
          data: {
            customerId: sale.customerId,
            saleId: sale.id,
            type: DebtTransactionType.RETURN,
            amount: refundDebt,
            note: `Qaytarish: ${label}`,
          },
        });
      }

      const updatedSale = await tx.sale.findUniqueOrThrow({
        where: { id: sale.id },
        include: SALE_INCLUDE,
      });

      return { returnId: created.id, sale: updatedSale };
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}
