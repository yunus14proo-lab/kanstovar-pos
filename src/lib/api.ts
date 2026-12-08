import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { ApiError, badRequest, type ApiErrorBody } from "@/lib/api-errors";

// Xato klasslari Next'ga bog'liq bo'lmagan faylda; bu yerdan ham eksport
// qilinadi, shuning uchun `@/lib/api` dan import qilgan kod o'zgarmaydi.
export {
  ApiError,
  badRequest,
  conflict,
  insufficientStock,
  notFound,
  type ApiErrorBody,
} from "@/lib/api-errors";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function created<T>(data: T): NextResponse {
  return NextResponse.json(data, { status: 201 });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse<ApiErrorBody> {
  return NextResponse.json<ApiErrorBody>(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status },
  );
}

const CONNECTION_ERROR_PATTERN =
  /connection terminated|connection ended|connection closed|server closed the connection|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|timeout expired|can't reach database/i;

/**
 * Bazaga ulanish uzilganini aniqlaydi.
 *
 * Prisma 7 driver adapteri `pg` xatosini O'Z SINFIGA o'ramaydi: oddiy
 * `Error` keladi, faqat unga `clientVersion` biriktirilgan. Shuning uchun
 * sinf bo'yicha emas, shu belgi va xabar bo'yicha tekshiramiz.
 *
 * Amalda bu ko'pincha Neon kabi "uxlaydigan" baza uyg'onayotganda chiqadi.
 */
function isDatabaseConnectionError(error: unknown): error is Error {
  if (!(error instanceof Error)) return false;

  const fromPrisma =
    typeof (error as { clientVersion?: unknown }).clientVersion === "string";
  if (!fromPrisma) return false;

  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth += 1) {
    if (CONNECTION_ERROR_PATTERN.test(current.message)) return true;
    current = (current as { cause?: unknown }).cause;
  }

  return false;
}

/** Route handler'lardagi `catch` bloklari uchun yagona xato mapper. */
export function handleApiError(error: unknown): NextResponse<ApiErrorBody> {
  // Next.js ichki signallari (prerender bailout, redirect, notFound) bizning
  // xato mapperimizga tushmasligi kerak - ularni qaytarib otamiz.
  unstable_rethrow(error);

  if (error instanceof ApiError) {
    return errorResponse(error.status, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) {
    return errorResponse(422, "VALIDATION_ERROR", "Ma'lumotlar noto'g'ri", {
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002": {
        const target = (error.meta?.target as string[] | undefined)?.join(", ");
        return errorResponse(
          409,
          "UNIQUE_VIOLATION",
          target
            ? `Bu qiymat allaqachon band: ${target}`
            : "Bu qiymat allaqachon band",
        );
      }
      case "P2025":
        return errorResponse(404, "NOT_FOUND", "Yozuv topilmadi");
      case "P2003":
        return errorResponse(
          409,
          "FOREIGN_KEY_VIOLATION",
          "Bog'liq yozuvlar mavjud, amal bajarilmadi",
        );
      case "P2028":
      case "P2034":
        // Tranzaksiya ulanish kutib qoldi yoki yozuv konflikti bo'ldi.
        // Bu vaqtinchalik holat — amal bajarilmagan, qayta urinish mumkin.
        console.warn(`[api] Tranzaksiya qayta urinishga muhtoj (${error.code})`);
        return errorResponse(
          503,
          "TRANSACTION_RETRY",
          "Baza hozir band, amal bajarilmadi. Qayta urinib ko'ring.",
        );
      default:
        break;
    }
  }

  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    isDatabaseConnectionError(error)
  ) {
    console.error("[api] Bazaga ulanmadi:", error.message);
    return errorResponse(
      503,
      "DATABASE_UNAVAILABLE",
      "Ma'lumotlar bazasiga ulanib bo'lmadi. Bir lahzadan keyin qayta urinib ko'ring.",
    );
  }

  console.error("[api] Kutilmagan xato:", error);
  return errorResponse(500, "INTERNAL_ERROR", "Serverda kutilmagan xato");
}

/** `?page=&limit=` ni o'qiydi. */
export function readPagination(
  searchParams: URLSearchParams,
  { defaultLimit = 50, maxLimit = 200 } = {},
) {
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawLimit = Number(searchParams.get("limit") ?? defaultLimit);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit;

  return { page, limit, skip: (page - 1) * limit, take: limit };
}

/** JSON body'ni xavfsiz o'qiydi. */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw badRequest("JSON body noto'g'ri yoki bo'sh");
  }
}
