import { z } from "zod";

import {
  DebtTransactionType,
  MovementType,
  PaymentType,
  UnitType,
  UserRole,
} from "@/generated/prisma/enums";
import { RECEIPT_WIDTH_LABELS } from "@/lib/receipt-width";

/**
 * Pul qiymati. Aniqlik yo'qolmasligi uchun string ko'rinishida saqlanadi
 * (number ham qabul qilinadi, lekin darhol stringga aylantiriladi).
 * Route handler keyin `money()` bilan Decimal'ga o'giradi.
 */
const MONEY_PATTERN = /^-?\d{1,12}(\.\d{1,2})?$/;

export const moneySchema = z
  .union([z.number(), z.string()])
  .transform((value) =>
    typeof value === "number" ? String(value) : value.trim(),
  )
  .refine((value) => MONEY_PATTERN.test(value), {
    message: "Noto'g'ri pul qiymati (maksimum 2 o'nli xona)",
  });

export const positiveMoneySchema = moneySchema.refine(
  (value) => !value.startsWith("-"),
  { message: "Qiymat manfiy bo'lishi mumkin emas" },
);

export const nonZeroPositiveMoneySchema = positiveMoneySchema.refine(
  (value) => Number(value) > 0,
  { message: "Qiymat 0 dan katta bo'lishi kerak" },
);

export const cuidSchema = z.string().trim().min(1, "ID bo'sh bo'lmasligi kerak");

export const barcodeSchema = z
  .string()
  .trim()
  .regex(/^\d{8,14}$/, "Shtrix-kod 8-14 raqamdan iborat bo'lishi kerak");

export const positiveIntSchema = z
  .number()
  .int("Butun son kerak")
  .positive("0 dan katta bo'lishi kerak");

export const nonNegativeIntSchema = z
  .number()
  .int("Butun son kerak")
  .min(0, "Manfiy bo'lishi mumkin emas");

// ---------------------------------------------------------------------------
// Tovar
// ---------------------------------------------------------------------------

export const productCreateSchema = z.object({
  name: z.string().trim().min(1, "Tovar nomi kerak").max(200),
  /// Bo'sh qoldirilsa, "200" prefiksli ichki EAN-13 generatsiya qilinadi.
  barcode: barcodeSchema.optional(),
  category: z.string().trim().min(1, "Kategoriya kerak").max(100),
  costPrice: positiveMoneySchema,
  sellPrice: positiveMoneySchema,
  stockQty: nonNegativeIntSchema.default(0),
  minStockAlert: nonNegativeIntSchema.default(5),
  unitType: z.enum(UnitType).default(UnitType.PIECE),
  packSize: positiveIntSchema.default(1),
  isActive: z.boolean().default(true),
});

export const productUpdateSchema = productCreateSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Kamida bitta maydon yuborilishi kerak",
  });

// ---------------------------------------------------------------------------
// Sotuv
// ---------------------------------------------------------------------------

export const saleItemInputSchema = z.object({
  productId: cuidSchema,
  quantity: positiveIntSchema,
  /// Berilmasa, tovarning hozirgi `sellPrice` qiymati olinadi.
  unitPrice: positiveMoneySchema.optional(),
});

export const saleCreateSchema = z
  .object({
    items: z.array(saleItemInputSchema).min(1, "Kamida bitta tovar kerak"),
    discount: positiveMoneySchema.default("0"),
    paymentType: z.enum(PaymentType),
    customerId: cuidSchema.optional(),
    /// MIXED to'lov uchun taqsimot. CASH/CARD/DEBT da avtomatik to'ldiriladi.
    paidCash: positiveMoneySchema.optional(),
    paidCard: positiveMoneySchema.optional(),
    paidDebt: positiveMoneySchema.optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) =>
      data.paymentType !== PaymentType.DEBT &&
      data.paymentType !== PaymentType.MIXED
        ? true
        : Boolean(data.customerId),
    {
      message: "Qarzga sotishda mijoz (customerId) ko'rsatilishi shart",
      path: ["customerId"],
    },
  )
  .refine(
    (data) =>
      data.paymentType !== PaymentType.MIXED ||
      data.paidCash !== undefined ||
      data.paidCard !== undefined ||
      data.paidDebt !== undefined,
    {
      message:
        "MIXED to'lovda paidCash / paidCard / paidDebt taqsimoti yuborilishi kerak",
      path: ["paidCash"],
    },
  )
  .refine(
    (data) =>
      new Set(data.items.map((item) => item.productId)).size ===
      data.items.length,
    {
      message: "Bir xil tovar ro'yxatda takrorlanmasligi kerak",
      path: ["items"],
    },
  );

// ---------------------------------------------------------------------------
// Qaytarish (vozvrat)
// ---------------------------------------------------------------------------

export const returnCreateSchema = z.object({
  items: z
    .array(
      z.object({ saleItemId: cuidSchema, quantity: positiveIntSchema }),
    )
    .min(1, "Qaytariladigan tovarni tanlang")
    .refine(
      (items) =>
        new Set(items.map((item) => item.saleItemId)).size === items.length,
      { message: "Bir qator ro'yxatda takrorlanmasligi kerak" },
    ),
  note: z.string().trim().max(400).optional(),
});

// ---------------------------------------------------------------------------
// Ombor: kirim va korrektirovka
// ---------------------------------------------------------------------------

export const COST_MODES = ["AVERAGE", "LAST"] as const;

export const purchaseItemSchema = z.object({
  productId: cuidSchema,
  quantity: positiveIntSchema,
  unitCost: positiveMoneySchema,
});

export const purchaseCreateSchema = z.object({
  items: z.array(purchaseItemSchema).min(1, "Kamida bitta tovar kerak"),
  /// AVERAGE — o'rtacha tortilgan tannarx, LAST — oxirgi kirim narxi.
  costMode: z.enum(COST_MODES).default("AVERAGE"),
  note: z.string().trim().max(500).optional(),
});

export const stockAdjustSchema = z.object({
  productId: cuidSchema,
  /// Musbat — qo'shish, manfiy — ayirish.
  quantity: z
    .number()
    .int("Butun son kerak")
    .refine((value) => value !== 0, { message: "0 bo'lishi mumkin emas" }),
  type: z
    .enum([MovementType.ADJUSTMENT, MovementType.RETURN])
    .default(MovementType.ADJUSTMENT),
  unitCost: positiveMoneySchema.optional(),
  note: z.string().trim().max(500).optional(),
});

// ---------------------------------------------------------------------------
// Mijoz va qarz
// ---------------------------------------------------------------------------

export const customerCreateSchema = z.object({
  fullName: z.string().trim().min(1, "Mijoz ismi kerak").max(200),
  phone: z
    .string()
    .trim()
    .min(7, "Telefon raqam juda qisqa")
    .max(32)
    .regex(/^[\d+()\s-]+$/, "Telefon raqamda faqat raqam va + ( ) - bo'ladi"),
  notes: z.string().trim().max(1000).optional(),
  isActive: z.boolean().default(true),
});

export const customerUpdateSchema = customerCreateSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Kamida bitta maydon yuborilishi kerak",
  });

export const debtPaymentSchema = z.object({
  amount: nonZeroPositiveMoneySchema,
  note: z.string().trim().max(500).optional(),
});

// ---------------------------------------------------------------------------
// Do'kon sozlamalari
// ---------------------------------------------------------------------------

export const storeSettingsUpdateSchema = z
  .object({
    storeName: z.string().trim().min(1).max(200),
    address: z.string().trim().max(300).nullable(),
    phone: z.string().trim().max(32).nullable(),
    receiptFooter: z.string().trim().max(500).nullable(),
    currency: z.string().trim().min(1).max(16),
    receiptWidth: z.enum(RECEIPT_WIDTH_LABELS),
    telegramBotToken: z.string().trim().max(200).nullable(),
    telegramChatId: z.string().trim().max(64).nullable(),
    allowNegativeStock: z.boolean(),
    autoReportEnabled: z.boolean(),
    /// Kechki hisobot vaqti: 22:00 — 23:59.
    /// 00:00 ataylab kiritilmagan — u allaqachon ertangi kun, hisobot esa
    /// "bugun" uchun tuziladi.
    autoReportHour: z
      .number()
      .int()
      .min(22, "Soat 22 dan erta bo'lmasligi kerak")
      .max(23, "Soat 23 dan kech bo'lmasligi kerak"),
    autoReportMinute: z.number().int().min(0).max(59),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(
        (value) => {
          try {
            new Intl.DateTimeFormat("en", { timeZone: value });
            return true;
          } catch {
            return false;
          }
        },
        { message: "Vaqt mintaqasi noto'g'ri (masalan: Asia/Tashkent)" },
      ),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Kamida bitta maydon yuborilishi kerak",
  });

// ---------------------------------------------------------------------------
// Xodimlar (PIN bilan kirish)
// ---------------------------------------------------------------------------

export const pinCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "PIN aniq 4 ta raqamdan iborat bo'lishi kerak");

export const userCreateSchema = z.object({
  name: z.string().trim().min(1, "Xodim ismi kerak").max(100),
  pinCode: pinCodeSchema,
  role: z.enum(UserRole).default(UserRole.CASHIER),
  isActive: z.boolean().default(true),
});

export const userUpdateSchema = userCreateSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Kamida bitta maydon yuborilishi kerak",
  });

/** Kassada PIN kiritib kirish. */
export const pinLoginSchema = z.object({ pinCode: pinCodeSchema });

// ---------------------------------------------------------------------------
// Tiplar
// ---------------------------------------------------------------------------

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type SaleCreateInput = z.infer<typeof saleCreateSchema>;
export type ReturnCreateInput = z.infer<typeof returnCreateSchema>;
export type PurchaseCreateInput = z.infer<typeof purchaseCreateSchema>;
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type DebtPaymentInput = z.infer<typeof debtPaymentSchema>;
export type StoreSettingsUpdateInput = z.infer<
  typeof storeSettingsUpdateSchema
>;
export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type CostMode = (typeof COST_MODES)[number];
export type {
  DebtTransactionType,
  MovementType,
  PaymentType,
  UnitType,
  UserRole,
};
