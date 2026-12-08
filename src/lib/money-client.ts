/**
 * Brauzer tomonida pul arifmetikasi.
 *
 * Server tomonda `Prisma.Decimal` ishlatiladi (src/lib/money.ts), lekin u
 * Prisma klientini tortadi. Shuning uchun UI uchun alohida, Prisma'ga bog'liq
 * bo'lmagan modul: barcha hisob-kitob BUTUN SONDA — tiyinda — bajariladi,
 * shunda 0.1 + 0.2 kabi float xatolari bo'lmaydi.
 *
 * Decimal(14, 2) maksimumi ~1e12, tiyinda ~1e14 — Number.MAX_SAFE_INTEGER
 * (9e15) dan ancha kichik, ya'ni butun sonli hisob xavfsiz.
 */

export const MONEY_SCALE = 2;
const MINOR_FACTOR = 100;
const MONEY_PATTERN = /^(-?)(\d*)(?:\.(\d*))?$/;

/** "1200.50" yoki 1200.5 -> 120050 (tiyin) */
export function toMinor(value: string | number): number {
  const raw =
    typeof value === "number" ? value.toFixed(MONEY_SCALE) : value.trim();

  const match = MONEY_PATTERN.exec(raw);
  if (!match || (match[2] === "" && (match[3] ?? "") === "")) {
    throw new Error(`Noto'g'ri pul qiymati: "${raw}"`);
  }

  const sign = match[1] === "-" ? -1 : 1;
  const whole = match[2] === "" ? 0 : Number(match[2]);
  const frac = Number((match[3] ?? "").padEnd(MONEY_SCALE, "0").slice(0, MONEY_SCALE));

  return sign * (whole * MINOR_FACTOR + frac);
}

/** 120050 -> "1200.50" (API ga yuborish uchun) */
export function fromMinor(minor: number): string {
  const rounded = Math.round(minor);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / MINOR_FACTOR);
  const frac = String(abs % MINOR_FACTOR).padStart(MONEY_SCALE, "0");
  return `${sign}${whole}.${frac}`;
}

/** 120050 -> 1200.5 (faqat ko'rsatish uchun) */
export function minorToNumber(minor: number): number {
  return minor / MINOR_FACTOR;
}

export function multiplyMinor(minor: number, qty: number): number {
  return Math.round(minor * qty);
}

export function sumMinor(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Foydalanuvchi kiritgan matn to'g'ri pul qiymatimi? */
export function isValidMoneyInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed === "") return false;
  const match = MONEY_PATTERN.exec(trimmed);
  if (!match) return false;
  if (match[2] === "" && (match[3] ?? "") === "") return false;
  return (match[3] ?? "").length <= MONEY_SCALE;
}
