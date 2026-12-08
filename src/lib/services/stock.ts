import type { Prisma } from "@/generated/prisma/client";
import { MovementType } from "@/generated/prisma/enums";
import { insufficientStock, notFound } from "@/lib/api-errors";
import { money, weightedAverageCost } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { PurchaseCreateInput, StockAdjustInput } from "@/lib/validators";

import { getOrCreateSettings } from "./settings";

/**
 * Omborga kirim (PURCHASE) — bitta tranzaksiya ichida:
 *   1. `Product.stockQty` oshiriladi;
 *   2. `costPrice` yangilanadi (AVERAGE — o'rtacha tortilgan, LAST — oxirgi narx);
 *   3. Har bir pozitsiya uchun `StockMovement` ("PURCHASE", musbat miqdor) yoziladi.
 */
export async function receivePurchase(input: PurchaseCreateInput) {
  return prisma.$transaction(
    async (tx) => {
      const productIds = [...new Set(input.items.map((item) => item.productId))];

      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });

      const missingIds = productIds.filter(
        (id) => !products.some((product) => product.id === id),
      );
      if (missingIds.length > 0) {
        throw notFound(`Tovar topilmadi: ${missingIds.join(", ")}`);
      }

      // Tranzaksiya ichidagi joriy holat (bir tovar bir necha marta kelishi mumkin).
      const state = new Map(
        products.map((product) => [
          product.id,
          { qty: product.stockQty, cost: money(product.costPrice) },
        ]),
      );

      const results: {
        product: Awaited<ReturnType<typeof tx.product.update>>;
        movementQuantity: number;
        unitCost: string;
      }[] = [];

      for (const item of input.items) {
        const current = state.get(item.productId)!;
        const unitCost = money(item.unitCost);

        const newCost =
          input.costMode === "LAST"
            ? unitCost
            : weightedAverageCost({
                currentQty: current.qty,
                currentCost: current.cost,
                incomingQty: item.quantity,
                incomingCost: unitCost,
              });

        const product = await tx.product.update({
          where: { id: item.productId },
          data: {
            stockQty: { increment: item.quantity },
            costPrice: newCost,
          },
        });

        state.set(item.productId, {
          qty: current.qty + item.quantity,
          cost: newCost,
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: MovementType.PURCHASE,
            quantity: item.quantity,
            unitCost,
            note: input.note ?? null,
          },
        });

        results.push({
          product,
          movementQuantity: item.quantity,
          unitCost: unitCost.toFixed(2),
        });
      }

      return results;
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}

/**
 * Qo'lda korrektirovka yoki qaytarish (ADJUSTMENT / RETURN).
 * `quantity` musbat — qo'shadi, manfiy — ayiradi.
 */
export async function adjustStock(input: StockAdjustInput) {
  const settings = await getOrCreateSettings();

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
    });

    if (!product) {
      throw notFound(`Tovar topilmadi: ${input.productId}`);
    }

    const newQty = product.stockQty + input.quantity;

    if (newQty < 0 && !settings.allowNegativeStock) {
      throw insufficientStock({
        productId: product.id,
        name: product.name,
        available: product.stockQty,
        requested: Math.abs(input.quantity),
      });
    }

    const unitCost = money(input.unitCost ?? product.costPrice);

    const updated = await tx.product.update({
      where: { id: product.id },
      data: { stockQty: { increment: input.quantity } },
    });

    const movement = await tx.stockMovement.create({
      data: {
        productId: product.id,
        type: input.type,
        quantity: input.quantity,
        unitCost,
        note: input.note ?? null,
      },
    });

    return { product: updated, movement };
  }, { maxWait: 10_000, timeout: 20_000 });
}

/** Tovar uchun shtrix-kod bandligini tekshiradi. */
export async function barcodeExists(
  barcode: string,
  client: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<boolean> {
  const found = await client.product.findUnique({
    where: { barcode },
    select: { id: true },
  });
  return found !== null;
}


