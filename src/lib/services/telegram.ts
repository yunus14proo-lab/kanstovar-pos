import "server-only";

/**
 * Telegram Bot API ga xabar yuborish.
 *
 * MUHIM: bot tokeni hech qachon logga ham, javobga ham tushmasligi kerak -
 * u do'kon nomidan xabar yuborish huquqini beradi. Shuning uchun xatolar
 * matnidan token olib tashlanadi.
 */

const TELEGRAM_API = "https://api.telegram.org";
// Qisqa timeout: internet yo'q do'konda "Hozir yuborish" uzoq osilib qolmasin.
const REQUEST_TIMEOUT_MS = 6_000;

export type TelegramResult =
  | { ok: true }
  | { ok: false; reason: string; retryable: boolean };

type TelegramApiResponse = {
  ok: boolean;
  description?: string;
  error_code?: number;
};

/** Telegram xatosini do'kon xodimi tushunadigan xabarga aylantiradi. */
function explain(status: number, description: string | undefined): string {
  const text = (description ?? "").toLowerCase();

  if (status === 401 || text.includes("unauthorized")) {
    return "Bot tokeni noto'g'ri yoki bekor qilingan";
  }
  if (text.includes("chat not found")) {
    return "Chat ID topilmadi. Botni o'sha chatga qo'shganingizni tekshiring";
  }
  if (text.includes("bot was blocked") || text.includes("bot can't initiate")) {
    return "Bot bloklangan yoki suhbat boshlanmagan. Botga bir marta /start yuboring";
  }
  if (text.includes("not enough rights") || text.includes("forbidden")) {
    return "Botda o'sha chatga yozish huquqi yo'q";
  }
  if (status === 429) {
    return "Telegram so'rovlarni cheklab qo'ydi, birozdan keyin urinib ko'ring";
  }

  return description ? `Telegram xatosi: ${description}` : `Telegram xatosi (${status})`;
}

/** Vaqtinchalik (qayta urinsa o'tishi mumkin) xatolarmi? */
function isRetryable(status: number): boolean {
  return status === 429 || status >= 500;
}

export async function sendTelegramMessage(params: {
  token: string;
  chatId: string;
  text: string;
}): Promise<TelegramResult> {
  const { token, chatId, text } = params;

  if (token.trim() === "") {
    return {
      ok: false,
      reason: "Bot tokeni sozlanmagan",
      retryable: false,
    };
  }
  if (chatId.trim() === "") {
    return { ok: false, reason: "Chat ID sozlanmagan", retryable: false };
  }

  let response: Response;
  try {
    response = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      reason: timedOut
        ? "Telegram javob bermadi (vaqt tugadi)"
        : "Telegram serveriga ulanib bo'lmadi (internetni tekshiring)",
      retryable: true,
    };
  }

  let body: TelegramApiResponse | null = null;
  try {
    body = (await response.json()) as TelegramApiResponse;
  } catch {
    body = null;
  }

  if (!response.ok || body?.ok !== true) {
    return {
      ok: false,
      reason: explain(response.status, body?.description),
      retryable: isRetryable(response.status),
    };
  }

  return { ok: true };
}

/** HTML parse_mode uchun matnni xavfsizlaydi. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
