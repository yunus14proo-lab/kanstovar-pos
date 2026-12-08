/** Brauzer tomonidan API bilan ishlash. */

export type ApiErrorPayload = {
  code: string;
  message: string;
  details?: unknown;
};

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

/** Tarmoq uzilgan yoki javob kelmagan holat (so'rov natijasi NOMA'LUM). */
export class NetworkError extends Error {
  constructor(message = "Serverga ulanib bo'lmadi") {
    super(message);
    this.name = "NetworkError";
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      cache: "no-store",
      headers: {
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new NetworkError();
  }

  const text = await response.text();
  let body: unknown = null;
  if (text !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const payload =
      body !== null && typeof body === "object" && "error" in body
        ? ((body as { error: ApiErrorPayload }).error)
        : { code: "UNKNOWN", message: `Xato ${response.status}` };

    throw new ApiClientError(response.status, payload);
  }

  return body as T;
}

/** Bosqichma-bosqich kutish vaqtlari (ms). */
const RETRY_DELAYS_MS = [300, 800, 1600];

export const MAX_SALE_ATTEMPTS = RETRY_DELAYS_MS.length + 1;

/**
 * Yozuv (POST) uchun XAVFSIZ qayta yuborish kodlari.
 *
 * Faqat `TRANSACTION_RETRY`: u serverda tranzaksiya BOSHLANMAGANINI
 * bildiradi, ya'ni takrorlash ikkinchi chek yozmaydi.
 *
 * `DATABASE_UNAVAILABLE` bu ro'yxatda YO'Q: ulanish COMMIT javobini kutayotgan
 * paytda uzilsa, sotuv o'tgan bo'lishi ham mumkin.
 */
export const WRITE_RETRY_CODES = ["TRANSACTION_RETRY"] as const;

/**
 * O'qish (GET) uchun qayta yuborish kodlari. O'qish idempotent, shuning uchun
 * baza uyg'onayotgan paytdagi uzilishni ham qayta urinib ko'rsa bo'ladi.
 */
export const READ_RETRY_CODES = [
  "TRANSACTION_RETRY",
  "DATABASE_UNAVAILABLE",
] as const;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * `TRANSACTION_RETRY` (503) holatida avtomatik qayta yuboradi.
 *
 * NEGA FAQAT SHU KOD: 503 TRANSACTION_RETRY serverda tranzaksiya
 * BOSHLANMAGANINI bildiradi (Prisma P2028/P2034), ya'ni sotuv yozilmagan va
 * so'rovni takrorlash ikki marta chek yozib qo'ymaydi.
 *
 * Tarmoq xatosida (`NetworkError`) QAYTA YUBORILMAYDI: javob kelmagani
 * sotuv o'tmaganini bildirmaydi - takrorlash ikkinchi chek yozib qo'yishi
 * mumkin. Bunday holatda foydalanuvchi sotuvlar ro'yxatini tekshirishi kerak.
 */
export async function apiFetchWithRetry<T>(
  path: string,
  init: RequestInit,
  onRetry?: (attempt: number, total: number) => void,
  retryCodes: readonly string[] = WRITE_RETRY_CODES,
): Promise<T> {
  let lastError: ApiClientError | null = null;

  for (let attempt = 0; attempt < MAX_SALE_ATTEMPTS; attempt += 1) {
    try {
      return await apiFetch<T>(path, init);
    } catch (error) {
      const retryable =
        error instanceof ApiClientError && retryCodes.includes(error.code);

      if (!retryable) throw error;

      lastError = error;

      if (attempt === MAX_SALE_ATTEMPTS - 1) break;

      onRetry?.(attempt + 2, MAX_SALE_ATTEMPTS);
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }

  throw lastError;
}

/** Xato obyektidan foydalanuvchiga ko'rsatiladigan matn. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof NetworkError) return error.message;
  if (error instanceof Error) return error.message;
  return "Kutilmagan xato";
}
