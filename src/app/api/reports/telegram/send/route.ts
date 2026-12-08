import { ApiError, handleApiError, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth-guard";
import { IS_DEMO } from "@/lib/demo";
import { sendDailyReportNow } from "@/lib/services/daily-report";
import { getOrCreateSettings } from "@/lib/services/settings";

/**
 * POST /api/reports/telegram/send - bugungi hisobotni DARHOL yuboradi.
 *
 * Faqat ADMIN. Kunlik takrorlanmaslik hisoblagichiga tegmaydi: kechqurun
 * server o'chiq bo'lgan bo'lishi mumkin, shuning uchun qo'lda yuborish
 * har doim ishlashi kerak.
 */
export async function POST() {
  try {
    await requireAdmin();

    if (IS_DEMO) {
      throw new ApiError(
        403,
        "Demo rejimida Telegram hisoboti o'chirilgan",
        "DEMO_DISABLED",
      );
    }

    const settings = await getOrCreateSettings();
    const outcome = await sendDailyReportNow(settings);

    switch (outcome.status) {
      case "sent":
        return ok({
          status: "sent",
          dateKey: outcome.dateKey,
          salesCount: outcome.salesCount,
        });

      case "not-configured":
        throw new ApiError(
          400,
          outcome.reason,
          "TELEGRAM_NOT_CONFIGURED",
        );

      case "failed":
        throw new ApiError(
          502,
          outcome.reason,
          "TELEGRAM_SEND_FAILED",
          { retryable: outcome.retryable },
        );

      default:
        throw new ApiError(
          500,
          "Hisobot yuborilmadi",
          "TELEGRAM_SEND_FAILED",
        );
    }
  } catch (error) {
    return handleApiError(error);
  }
}
