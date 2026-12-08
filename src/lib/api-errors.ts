/**
 * Boshqarilgan API xatolari.
 *
 * Alohida faylda turadi, chunki Next.js'ga bog'liq emas: xizmatlar
 * (`services/sales.ts`, `services/stock.ts`) shularni tashlaydi va ular
 * Next tashqarisida ham - masalan `npm run demo:reset` skriptida -
 * ishlashi kerak. `api.ts` bularni qayta eksport qiladi, shuning uchun
 * `@/lib/api` dan import qilgan kod o'zgarmaydi.
 */

/** API xatoliklari uchun bitta umumiy format. */
export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

/** Boshqarilgan (kutilgan) API xatosi. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    status: number,
    message: string,
    code = "BAD_REQUEST",
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, message, "BAD_REQUEST", details);

export const notFound = (message = "Topilmadi") =>
  new ApiError(404, message, "NOT_FOUND");

export const conflict = (message: string, details?: unknown) =>
  new ApiError(409, message, "CONFLICT", details);

export const insufficientStock = (details: unknown) =>
  new ApiError(409, "Omborda tovar yetarli emas", "INSUFFICIENT_STOCK", details);
