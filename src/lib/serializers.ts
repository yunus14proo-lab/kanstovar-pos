import type {
  Customer,
  DebtTransaction,
  Product,
  Return,
  ReturnItem,
  Sale,
  SaleItem,
  StockMovement,
  StoreSettings,
  User,
} from "@/generated/prisma/client";

import { sum, toMoneyString } from "./money";
import { receiptWidthToLabel } from "./receipt-width";

/**
 * Decimal va Date qiymatlarini JSON uchun xavfsiz ko'rinishga o'tkazadi.
 * Pul — string (float aniqligi yo'qolmasligi uchun), vaqt — ISO string.
 */

export type ProductDto = ReturnType<typeof serializeProduct>;
export type SaleDto = ReturnType<typeof serializeSale>;
export type CustomerDto = ReturnType<typeof serializeCustomer>;
export type StockMovementDto = ReturnType<typeof serializeStockMovement>;
export type DebtTransactionDto = ReturnType<typeof serializeDebtTransaction>;
export type StoreSettingsDto = ReturnType<typeof serializeStoreSettings>;
export type UserDto = ReturnType<typeof serializeUser>;

export function serializeProduct(product: Product) {
  return {
    id: product.id,
    name: product.name,
    barcode: product.barcode,
    category: product.category,
    costPrice: toMoneyString(product.costPrice),
    sellPrice: toMoneyString(product.sellPrice),
    stockQty: product.stockQty,
    minStockAlert: product.minStockAlert,
    unitType: product.unitType,
    packSize: product.packSize,
    isActive: product.isActive,
    isLowStock: product.stockQty <= product.minStockAlert,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export function serializeSaleItem(
  item: SaleItem & { product?: Pick<Product, "name" | "barcode" | "unitType"> },
) {
  return {
    id: item.id,
    productId: item.productId,
    productName: item.product?.name ?? null,
    barcode: item.product?.barcode ?? null,
    unitType: item.product?.unitType ?? null,
    quantity: item.quantity,
    unitPrice: toMoneyString(item.unitPrice),
    unitCost: toMoneyString(item.unitCost),
    subtotal: toMoneyString(item.subtotal),
  };
}

export function serializeSale(
  sale: Sale & {
    items?: (SaleItem & {
      product?: Pick<Product, "name" | "barcode" | "unitType">;
    })[];
    customer?: Pick<Customer, "id" | "fullName" | "phone"> | null;
    user?: Pick<User, "id" | "name" | "role"> | null;
    returns?: (Return & {
      items: ReturnItem[];
      user?: Pick<User, "name"> | null;
    })[];
  },
) {
  const returns = sale.returns ?? [];

  const returnedQty = new Map<string, number>();
  for (const entry of returns) {
    for (const item of entry.items) {
      returnedQty.set(
        item.saleItemId,
        (returnedQty.get(item.saleItemId) ?? 0) + item.quantity,
      );
    }
  }

  const items = (sale.items ?? []).map((item) => ({
    ...serializeSaleItem(item),
    returnedQty: returnedQty.get(item.id) ?? 0,
  }));

  /** NONE - qaytarilmagan, PARTIAL - qisman, FULL - hamma tovar qaytgan. */
  const returnStatus: "NONE" | "PARTIAL" | "FULL" =
    returns.length === 0
      ? "NONE"
      : items.every((item) => item.returnedQty >= item.quantity)
        ? "FULL"
        : "PARTIAL";

  return {
    id: sale.id,
    receiptNumber: sale.receiptNumber,
    totalAmount: toMoneyString(sale.totalAmount),
    discount: toMoneyString(sale.discount),
    finalAmount: toMoneyString(sale.finalAmount),
    totalProfit: toMoneyString(sale.totalProfit),
    paymentType: sale.paymentType,
    paidCash: toMoneyString(sale.paidCash),
    paidCard: toMoneyString(sale.paidCard),
    paidDebt: toMoneyString(sale.paidDebt),
    customerId: sale.customerId,
    customer: sale.customer
      ? {
          id: sale.customer.id,
          fullName: sale.customer.fullName,
          phone: sale.customer.phone,
        }
      : null,
    userId: sale.userId,
    user: sale.user
      ? { id: sale.user.id, name: sale.user.name, role: sale.user.role }
      : null,
    note: sale.note,
    createdAt: sale.createdAt.toISOString(),
    items,
    returnStatus,
    returnedAmount: toMoneyString(
      sum(returns.map((entry) => entry.totalAmount)),
    ),
    returns: returns.map((entry) => ({
      id: entry.id,
      returnNumber: entry.returnNumber,
      totalAmount: toMoneyString(entry.totalAmount),
      refundCash: toMoneyString(entry.refundCash),
      refundCard: toMoneyString(entry.refundCard),
      refundDebt: toMoneyString(entry.refundDebt),
      userName: entry.user?.name ?? null,
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export function serializeCustomer(
  customer: Customer & {
    /** Oxirgi qarz harakati (ro'yxatda ko'rsatish uchun). */
    debtTransactions?: { createdAt: Date }[];
  },
) {
  return {
    id: customer.id,
    fullName: customer.fullName,
    phone: customer.phone,
    totalDebt: toMoneyString(customer.totalDebt),
    notes: customer.notes,
    isActive: customer.isActive,
    lastDebtAt:
      customer.debtTransactions?.[0]?.createdAt.toISOString() ?? null,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
  };
}

export function serializeStockMovement(
  movement: StockMovement & {
    product?: Pick<Product, "name" | "barcode"> | null;
  },
) {
  return {
    id: movement.id,
    productId: movement.productId,
    productName: movement.product?.name ?? null,
    barcode: movement.product?.barcode ?? null,
    type: movement.type,
    quantity: movement.quantity,
    unitCost: toMoneyString(movement.unitCost),
    note: movement.note,
    createdAt: movement.createdAt.toISOString(),
  };
}

export function serializeDebtTransaction(
  transaction: DebtTransaction & {
    /** Qarz qaysi chekdan kelganini ko'rsatish uchun. */
    sale?: { receiptNumber: number } | null;
  },
) {
  return {
    id: transaction.id,
    customerId: transaction.customerId,
    saleId: transaction.saleId,
    receiptNumber: transaction.sale?.receiptNumber ?? null,
    type: transaction.type,
    amount: toMoneyString(transaction.amount),
    note: transaction.note,
    createdAt: transaction.createdAt.toISOString(),
  };
}

/**
 * @param options.includeSecrets `telegramBotToken` ni ham qaytaradi.
 *   Token — bu do'kon nomidan xabar yuborish huquqi, ya'ni parol kabi
 *   maxfiy. Shuning uchun u faqat ADMIN ga ko'rsatiladi; qolganlar uchun
 *   `null` qaytadi va sozlanganini `telegramConfigured` bildiradi.
 */
export function serializeStoreSettings(
  settings: StoreSettings,
  options: { includeSecrets?: boolean } = {},
) {
  return {
    id: settings.id,
    storeName: settings.storeName,
    address: settings.address,
    phone: settings.phone,
    receiptFooter: settings.receiptFooter,
    currency: settings.currency,
    receiptWidth: receiptWidthToLabel(settings.receiptWidth),
    telegramBotToken: options.includeSecrets
      ? settings.telegramBotToken
      : null,
    telegramConfigured: Boolean(settings.telegramBotToken),
    telegramChatId: settings.telegramChatId,
    allowNegativeStock: settings.allowNegativeStock,
    autoReportEnabled: settings.autoReportEnabled,
    autoReportHour: settings.autoReportHour,
    autoReportMinute: settings.autoReportMinute,
    timezone: settings.timezone,
    /// Avtomatik hisobot oxirgi marta qaysi kun uchun yuborilgani.
    lastAutoReportDate: settings.lastAutoReportDate,
    createdAt: settings.createdAt.toISOString(),
    updatedAt: settings.updatedAt.toISOString(),
  };
}

/**
 * Xodim DTO. DIQQAT: `pinCode` ataylab qaytarilmaydi - PIN hech qachon
 * API javobida chiqmasligi kerak.
 */
export function serializeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
