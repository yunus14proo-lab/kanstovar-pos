import "server-only";

import { prisma } from "@/lib/prisma";
import { shopClock } from "@/lib/shop-time";
import { runAutoReport } from "@/lib/services/daily-report";
import { SETTINGS_ID } from "@/lib/services/settings";

/**
 * Kechki hisobotni avtomatik yuborish.
 *
 * Har daqiqada tekshiradi: sozlangan vaqt kelganmi va bugun yuborilganmi.
 * Takrorlanmaslik bazada hal qilinadi (`runAutoReport` ichida kunni atomar
 * band qilish), shuning uchun server qayta ishga tushsa ham dublikat
 * bo'lmaydi.
 *
 * CHEKLOV: bu faqat server ishlab turganda ishlaydi. Agar kechqurun
 * kompyuter o'chiq bo'lsa, o'sha kunning hisoboti avtomatik ketmaydi -
 * shuning uchun Sozlamalarda "Hozir yuborish" tugmasi bor.
 */

const CHECK_INTERVAL_MS = 60_000;

let timer: ReturnType<typeof setInterval> | null = null;
let ticking = false;

async function tick(): Promise<void> {
  // Oldingi tekshiruv tugamagan bo'lsa (sekin baza), ustiga chiqmaymiz.
  if (ticking) return;
  ticking = true;

  try {
    const settings = await prisma.storeSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: {
        autoReportEnabled: true,
        autoReportHour: true,
        autoReportMinute: true,
        timezone: true,
        lastAutoReportDate: true,
      },
    });

    if (!settings?.autoReportEnabled) return;

    const { hour, minute } = shopClock(settings.timezone);
    const nowMinutes = hour * 60 + minute;
    const targetMinutes =
      settings.autoReportHour * 60 + settings.autoReportMinute;

    // Belgilangan vaqtgacha hali erta. Yarim tundan keyin ham shu shart
    // ishlaydi: kun almashgani uchun nowMinutes kichik bo'lib qoladi va
    // kechagi hisobot avtomatik ketmaydi (qo'lda yuborish qoladi).
    if (nowMinutes < targetMinutes) return;

    const outcome = await runAutoReport();

    switch (outcome.status) {
      case "sent":
        console.log(
          `[hisobot] ${outcome.dateKey} uchun kechki hisobot Telegramga yuborildi (${outcome.salesCount} chek)`,
        );
        break;
      case "failed":
        console.error(
          `[hisobot] ${outcome.dateKey} uchun yuborilmadi: ${outcome.reason}`,
        );
        break;
      case "not-configured":
        console.warn(`[hisobot] sozlanmagan: ${outcome.reason}`);
        break;
      default:
        // "already-sent" va "disabled" - har daqiqada logga yozmaymiz.
        break;
    }
  } catch (error) {
    console.error("[hisobot] tekshiruvda kutilmagan xato:", error);
  } finally {
    ticking = false;
  }
}

/** Server ishga tushganda bir marta chaqiriladi (src/instrumentation.ts). */
export function startReportScheduler(): void {
  if (timer !== null) return;

  timer = setInterval(() => {
    void tick();
  }, CHECK_INTERVAL_MS);

  // Taymer jarayonni tirik ushlab turmasin.
  timer.unref?.();

  console.log("[hisobot] kechki hisobot rejalashtiruvchisi ishga tushdi");
}

export function stopReportScheduler(): void {
  if (timer === null) return;
  clearInterval(timer);
  timer = null;
}
