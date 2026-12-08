import { create } from "zustand";

import type { PaymentType, UnitType } from "@/generated/prisma/enums";
import { fromMinor, multiplyMinor, sumMinor, toMinor } from "@/lib/money-client";

/**
 * Kassa savatchasi.
 *
 * Barcha summalar BUTUN SONDA - tiyinda - saqlanadi, shuning uchun
 * 0.1 + 0.2 kabi float xatolari bo'lmaydi va Decimal(14,2) aniqligi saqlanadi.
 *
 * Yakuniy hisob-kitob har holda serverda, bazadagi narxlar bo'yicha qaytadan
 * bajariladi - bu yerdagi summalar faqat ekranda ko'rsatish uchun.
 */

export type CartLine = {
  productId: string;
  name: string;
  barcode: string;
  unitType: UnitType;
  /** Bazadagi sotuv narxi (tiyin). */
  sellPriceMinor: number;
  /** Kassir qo'lda o'zgartirgan narx (tiyin), bo'lsa. */
  overridePriceMinor?: number;
  quantity: number;
  /** Savatga qo'shilgan paytdagi ombor qoldig'i (ogohlantirish uchun). */
  stockQty: number;
};

export type CartProduct = {
  id: string;
  name: string;
  barcode: string;
  unitType: UnitType;
  /** API dan kelgan "1200.00" ko'rinishidagi narx. */
  sellPrice: string;
  stockQty: number;
};

type CartState = {
  lines: CartLine[];
  discountMinor: number;
  customerId: string | null;
  paymentType: PaymentType;
  /** MIXED uchun taqsimot (tiyin). */
  paidCashMinor: number;
  paidCardMinor: number;
  paidDebtMinor: number;

  addProduct: (product: CartProduct, quantity?: number) => void;
  removeLine: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  increment: (productId: string, step?: number) => void;
  decrement: (productId: string, step?: number) => void;
  setLinePrice: (productId: string, priceMinor: number | undefined) => void;
  /** Qoldiq ma'lumotini yangilaydi (sotuvdan keyin yoki qayta skanerlashda). */
  syncStock: (productId: string, stockQty: number) => void;

  setDiscountMinor: (minor: number) => void;
  setCustomerId: (customerId: string | null) => void;
  setPaymentType: (paymentType: PaymentType) => void;
  setPaidCashMinor: (minor: number) => void;
  setPaidCardMinor: (minor: number) => void;
  setPaidDebtMinor: (minor: number) => void;

  clear: () => void;
};

export const lineUnitPriceMinor = (line: CartLine): number =>
  line.overridePriceMinor ?? line.sellPriceMinor;

export const lineSubtotalMinor = (line: CartLine): number =>
  multiplyMinor(lineUnitPriceMinor(line), line.quantity);

const initialState = {
  lines: [] as CartLine[],
  discountMinor: 0,
  customerId: null as string | null,
  paymentType: "CASH" as PaymentType,
  paidCashMinor: 0,
  paidCardMinor: 0,
  paidDebtMinor: 0,
};

export const useCartStore = create<CartState>((set) => ({
  ...initialState,

  addProduct: (product, quantity = 1) =>
    set((state) => {
      const existing = state.lines.find(
        (line) => line.productId === product.id,
      );

      if (existing) {
        return {
          lines: state.lines.map((line) =>
            line.productId === product.id
              ? {
                  ...line,
                  quantity: line.quantity + quantity,
                  // Qoldiq va narxni eng yangi ma'lumot bilan yangilaymiz.
                  stockQty: product.stockQty,
                  sellPriceMinor: toMinor(product.sellPrice),
                }
              : line,
          ),
        };
      }

      const line: CartLine = {
        productId: product.id,
        name: product.name,
        barcode: product.barcode,
        unitType: product.unitType,
        sellPriceMinor: toMinor(product.sellPrice),
        quantity,
        stockQty: product.stockQty,
      };

      return { lines: [...state.lines, line] };
    }),

  removeLine: (productId) =>
    set((state) => ({
      lines: state.lines.filter((line) => line.productId !== productId),
    })),

  setQuantity: (productId, quantity) =>
    set((state) => ({
      lines:
        quantity <= 0
          ? state.lines.filter((line) => line.productId !== productId)
          : state.lines.map((line) =>
              line.productId === productId
                ? { ...line, quantity: Math.floor(quantity) }
                : line,
            ),
    })),

  increment: (productId, step = 1) =>
    set((state) => ({
      lines: state.lines.map((line) =>
        line.productId === productId
          ? { ...line, quantity: line.quantity + step }
          : line,
      ),
    })),

  decrement: (productId, step = 1) =>
    set((state) => ({
      lines: state.lines.flatMap((line) => {
        if (line.productId !== productId) return [line];
        const next = line.quantity - step;
        return next <= 0 ? [] : [{ ...line, quantity: next }];
      }),
    })),

  setLinePrice: (productId, priceMinor) =>
    set((state) => ({
      lines: state.lines.map((line) =>
        line.productId === productId
          ? { ...line, overridePriceMinor: priceMinor }
          : line,
      ),
    })),

  syncStock: (productId, stockQty) =>
    set((state) => ({
      lines: state.lines.map((line) =>
        line.productId === productId ? { ...line, stockQty } : line,
      ),
    })),

  setDiscountMinor: (minor) => set({ discountMinor: Math.max(0, minor) }),
  setCustomerId: (customerId) => set({ customerId }),

  setPaymentType: (paymentType) =>
    set((state) => ({
      paymentType,
      // Qarzdan boshqa turga o'tilsa, mijoz tanlovi kerak emas.
      customerId:
        paymentType === "DEBT" || paymentType === "MIXED"
          ? state.customerId
          : null,
      paidCashMinor: 0,
      paidCardMinor: 0,
      paidDebtMinor: 0,
    })),

  setPaidCashMinor: (minor) => set({ paidCashMinor: Math.max(0, minor) }),
  setPaidCardMinor: (minor) => set({ paidCardMinor: Math.max(0, minor) }),
  setPaidDebtMinor: (minor) => set({ paidDebtMinor: Math.max(0, minor) }),

  clear: () => set({ ...initialState, lines: [] }),
}));

// --- Selektorlar -----------------------------------------------------------

export const selectItemCount = (state: CartState): number =>
  state.lines.reduce((total, line) => total + line.quantity, 0);

export const selectTotalMinor = (state: CartState): number =>
  sumMinor(state.lines.map(lineSubtotalMinor));

export const selectFinalMinor = (state: CartState): number =>
  Math.max(0, selectTotalMinor(state) - state.discountMinor);

export const selectPaidMinor = (state: CartState): number =>
  state.paidCashMinor + state.paidCardMinor + state.paidDebtMinor;

/** Qoldig'idan oshib ketgan qatorlar. */
export const selectOverstockedLines = (state: CartState): CartLine[] =>
  state.lines.filter((line) => line.quantity > line.stockQty);

/** `POST /api/sales` uchun tayyor pozitsiyalar. */
export const selectSaleItems = (state: CartState) =>
  state.lines.map((line) => ({
    productId: line.productId,
    quantity: line.quantity,
    ...(line.overridePriceMinor === undefined
      ? {}
      : { unitPrice: fromMinor(line.overridePriceMinor) }),
  }));
