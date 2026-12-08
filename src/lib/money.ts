import { Prisma } from "@/generated/prisma/client";

/** Pul maydonlari uchun o'nli xonalar soni (DB: Decimal(14, 2)). */
export const MONEY_SCALE = 2;

export type MoneyInput = Prisma.Decimal | string | number;

/** Istalgan kiruvchi qiymatni 2 xonali Decimal pulga aylantiradi. */
export function money(value: MoneyInput): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(
    MONEY_SCALE,
    Prisma.Decimal.ROUND_HALF_UP,
  );
}

export const ZERO: Prisma.Decimal = money(0);

/** Decimal'larni xavfsiz qo'shadi (float emas). */
export function sum(values: MoneyInput[]): Prisma.Decimal {
  return money(
    values.reduce<Prisma.Decimal>(
      (acc, value) => acc.plus(new Prisma.Decimal(value)),
      new Prisma.Decimal(0),
    ),
  );
}

/** narx * son */
export function multiply(price: MoneyInput, qty: number): Prisma.Decimal {
  return money(new Prisma.Decimal(price).times(qty));
}

/**
 * O'rtacha tortilgan tannarx (Weighted Average Cost).
 * Omborda qoldiq 0 yoki manfiy bo'lsa — yangi tannarx qaytariladi.
 */
export function weightedAverageCost(params: {
  currentQty: number;
  currentCost: MoneyInput;
  incomingQty: number;
  incomingCost: MoneyInput;
}): Prisma.Decimal {
  const { currentQty, currentCost, incomingQty, incomingCost } = params;

  if (currentQty <= 0 || incomingQty <= 0) {
    return money(incomingCost);
  }

  const currentValue = new Prisma.Decimal(currentCost).times(currentQty);
  const incomingValue = new Prisma.Decimal(incomingCost).times(incomingQty);
  const totalQty = currentQty + incomingQty;

  return money(currentValue.plus(incomingValue).dividedBy(totalQty));
}

/** JSON javobida Decimal'ni string sifatida beradi (aniqlik yo'qolmasligi uchun). */
export function toMoneyString(value: MoneyInput): string {
  return money(value).toFixed(MONEY_SCALE);
}
