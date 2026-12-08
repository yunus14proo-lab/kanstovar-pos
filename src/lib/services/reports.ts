import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { PaymentType } from "@/generated/prisma/enums";
import { money, toMoneyString, ZERO } from "@/lib/money";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------------------
// Sotuv hisoboti
// ---------------------------------------------------------------------------

export type SalesSummary = Awaited<ReturnType<typeof buildSalesSummary>>;

type TopProductRow = {
  productId: string;
  name: string;
  barcode: string;
  quantity: number;
  revenue: string;
  profit: string;
};

/**
 * Sana oralig'i bo'yicha sotuv ko'rsatkichlari.
 *
 * @param cashierId Faqat shu kassirning cheklari (null - hammasi).
 * @param includeCashiers Kassirlar kesimini ham qo'shish (ADMIN uchun).
 *
 * QAYTARISH o'z sanasida ayiriladi (asl chek sanasida emas): tushum, foyda,
 * naqd/karta/qarz, kassir va tovar ko'rsatkichlari SOF qiymatda chiqadi.
 * Kassir filtri qaytarishni QABUL QILGAN xodim bo'yicha - pul uning
 * kassasidan chiqadi.
 */
export async function buildSalesSummary(params: {
  from: Date;
  to: Date;
  cashierId: string | null;
  includeCashiers: boolean;
}) {
  const { from, to, cashierId, includeCashiers } = params;

  const where: Prisma.SaleWhereInput = {
    createdAt: { gte: from, lte: to },
    ...(cashierId ? { userId: cashierId } : {}),
  };

  const returnWhere: Prisma.ReturnWhereInput = {
    createdAt: { gte: from, lte: to },
    ...(cashierId ? { userId: cashierId } : {}),
  };

  const [returned, returnsByCashier] = await Promise.all([
    prisma.return.aggregate({
      where: returnWhere,
      _count: { _all: true },
      _sum: {
        totalAmount: true,
        totalProfit: true,
        refundCash: true,
        refundCard: true,
        refundDebt: true,
      },
    }),
    includeCashiers
      ? prisma.return.groupBy({
          by: ["userId"],
          where: returnWhere,
          _sum: { totalAmount: true, totalProfit: true },
        })
      : Promise.resolve([]),
  ]);

  const [aggregate, byPaymentType, byCashier] = await Promise.all([
    prisma.sale.aggregate({
      where,
      _count: { _all: true },
      _sum: {
        totalAmount: true,
        discount: true,
        finalAmount: true,
        totalProfit: true,
        paidCash: true,
        paidCard: true,
        paidDebt: true,
      },
    }),
    prisma.sale.groupBy({
      by: ["paymentType"],
      where,
      _count: { _all: true },
      _sum: { finalAmount: true },
    }),
    includeCashiers
      ? prisma.sale.groupBy({
          by: ["userId"],
          where,
          _count: { _all: true },
          _sum: { finalAmount: true, totalProfit: true },
        })
      : Promise.resolve([]),
  ]);

  // Eng ko'p sotilganlar: foyda ustun ifodasi bo'lgani uchun xom SQL.
  // Pul qiymatlari `::text` bilan olinadi - float orqali aniqlik yo'qolmasin.
  const cashierFilter = cashierId
    ? Prisma.sql`AND s."userId" = ${cashierId}`
    : Prisma.empty;
  const returnCashierFilter = cashierId
    ? Prisma.sql`AND r."userId" = ${cashierId}`
    : Prisma.empty;

  const topProducts = await prisma.$queryRaw<TopProductRow[]>`
    WITH lines AS (
      SELECT
        si."productId",
        si.quantity                                   AS quantity,
        si.subtotal                                   AS revenue,
        (si."unitPrice" - si."unitCost") * si.quantity AS profit
      FROM sale_items si
      JOIN sales s ON s.id = si."saleId"
      WHERE s."createdAt" >= ${from}
        AND s."createdAt" <= ${to}
        ${cashierFilter}
      UNION ALL
      SELECT
        ri."productId",
        -ri.quantity,
        -ri.amount,
        -(ri.amount - ri."unitCost" * ri.quantity)
      FROM return_items ri
      JOIN returns r ON r.id = ri."returnId"
      WHERE r."createdAt" >= ${from}
        AND r."createdAt" <= ${to}
        ${returnCashierFilter}
    )
    SELECT
      l."productId"          AS "productId",
      p.name                 AS name,
      p.barcode              AS barcode,
      SUM(l.quantity)::int   AS quantity,
      SUM(l.revenue)::text   AS revenue,
      SUM(l.profit)::text    AS profit
    FROM lines l
    JOIN products p ON p.id = l."productId"
    GROUP BY l."productId", p.name, p.barcode
    HAVING SUM(l.quantity) > 0
    ORDER BY quantity DESC, SUM(l.revenue) DESC
    LIMIT 10
  `;

  const salesCount = aggregate._count._all;
  const salesAmount = money(aggregate._sum.finalAmount ?? ZERO);

  /** Sotuv yig'indisidan qaytarilganini ayiradi. */
  const net = (
    sold: Prisma.Decimal | null | undefined,
    back: Prisma.Decimal | null | undefined,
  ) => toMoneyString(money(sold ?? ZERO).minus(back ?? ZERO));

  // Sotuv qilgan yoki faqat qaytarish qabul qilgan xodimlar.
  const cashierRows = new Map<
    string | null,
    { count: number; revenue: Prisma.Decimal; profit: Prisma.Decimal }
  >();
  for (const row of byCashier) {
    cashierRows.set(row.userId, {
      count: row._count._all,
      revenue: money(row._sum.finalAmount ?? ZERO),
      profit: money(row._sum.totalProfit ?? ZERO),
    });
  }
  for (const row of returnsByCashier) {
    const current = cashierRows.get(row.userId) ?? {
      count: 0,
      revenue: ZERO,
      profit: ZERO,
    };
    cashierRows.set(row.userId, {
      count: current.count,
      revenue: current.revenue.minus(row._sum.totalAmount ?? ZERO),
      profit: current.profit.minus(row._sum.totalProfit ?? ZERO),
    });
  }

  const cashierIds = [...cashierRows.keys()].filter(
    (id): id is string => id !== null,
  );

  const cashierNames =
    cashierIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: cashierIds } },
          select: { id: true, name: true },
        })
      : [];

  const nameById = new Map(cashierNames.map((row) => [row.id, row.name]));

  return {
    totals: {
      salesCount,
      grossTotal: toMoneyString(aggregate._sum.totalAmount ?? ZERO),
      discount: toMoneyString(aggregate._sum.discount ?? ZERO),
      /** Sof tushum: sotuv minus qaytarish. */
      revenue: net(salesAmount, returned._sum.totalAmount),
      profit: net(aggregate._sum.totalProfit, returned._sum.totalProfit),
      /** O'rtacha chek qaytarishsiz, sotuv summasidan. */
      averageReceipt:
        salesCount > 0
          ? toMoneyString(money(salesAmount.dividedBy(salesCount)))
          : "0.00",
    },
    returns: {
      count: returned._count._all,
      amount: toMoneyString(returned._sum.totalAmount ?? ZERO),
      cash: toMoneyString(returned._sum.refundCash ?? ZERO),
      card: toMoneyString(returned._sum.refundCard ?? ZERO),
      debt: toMoneyString(returned._sum.refundDebt ?? ZERO),
    },
    /** Kassa smenasini yopish uchun: qaytarilgan pul ayirilgan. */
    tender: {
      cash: net(aggregate._sum.paidCash, returned._sum.refundCash),
      card: net(aggregate._sum.paidCard, returned._sum.refundCard),
      debt: net(aggregate._sum.paidDebt, returned._sum.refundDebt),
    },
    byPaymentType: byPaymentType.map((row) => ({
      paymentType: row.paymentType as PaymentType,
      count: row._count._all,
      amount: toMoneyString(row._sum.finalAmount ?? ZERO),
    })),
    topProducts: topProducts.map((row) => ({
      productId: row.productId,
      name: row.name,
      barcode: row.barcode,
      quantity: row.quantity,
      revenue: toMoneyString(row.revenue ?? "0"),
      profit: toMoneyString(row.profit ?? "0"),
    })),
    cashiers: [...cashierRows].map(([userId, row]) => ({
      userId,
      name: userId
        ? (nameById.get(userId) ?? "O'chirilgan xodim")
        : "Noma'lum",
      count: row.count,
      revenue: toMoneyString(row.revenue),
      profit: toMoneyString(row.profit),
    })),
  };
}

// ---------------------------------------------------------------------------
// Qarz daftari harakati
// ---------------------------------------------------------------------------

/** Oraliqda yozilgan qarzlar va qabul qilingan to'lovlar. */
export async function buildDebtMovement(from: Date, to: Date) {
  const rows = await prisma.debtTransaction.groupBy({
    by: ["type"],
    where: { createdAt: { gte: from, lte: to } },
    _count: { _all: true },
    _sum: { amount: true },
  });

  const find = (type: "DEBT_ADDED" | "PAYMENT") =>
    rows.find((row) => row.type === type);

  const added = find("DEBT_ADDED");
  const paid = find("PAYMENT");

  const outstanding = await prisma.customer.aggregate({
    where: { totalDebt: { gt: 0 } },
    _sum: { totalDebt: true },
    _count: { _all: true },
  });

  return {
    addedAmount: toMoneyString(added?._sum.amount ?? ZERO),
    addedCount: added?._count._all ?? 0,
    paidAmount: toMoneyString(paid?._sum.amount ?? ZERO),
    paidCount: paid?._count._all ?? 0,
    /** Hozirgi umumiy qarz (oraliqqa bog'liq emas). */
    outstandingAmount: toMoneyString(outstanding._sum.totalDebt ?? ZERO),
    outstandingCustomers: outstanding._count._all,
  };
}

// ---------------------------------------------------------------------------
// Kam qolgan tovarlar
// ---------------------------------------------------------------------------

type LowStockRow = { name: string; stockQty: number; minStockAlert: number };

/**
 * Qoldig'i ogohlantirish chegarasidan past tovarlar.
 * `stockQty <= minStockAlert` ustunlar solishtiruvi bo'lgani uchun xom SQL.
 */
export async function getLowStockProducts(limit = 8): Promise<LowStockRow[]> {
  return prisma.$queryRaw<LowStockRow[]>`
    SELECT name, "stockQty", "minStockAlert"
    FROM products
    WHERE "isActive" = true
      AND "stockQty" <= "minStockAlert"
    ORDER BY ("stockQty" - "minStockAlert") ASC, name ASC
    LIMIT ${limit}
  `;
}
