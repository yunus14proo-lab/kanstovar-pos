/**
 * Server ishga tushganda bir marta bajariladi (Next.js `register` konvensiyasi).
 *
 * Shu yerda kechki Telegram hisoboti rejalashtiruvchisi yoqiladi. Next.js da
 * ichki cron yo'q, shuning uchun oddiy daqiqalik taymer ishlatiladi -
 * takrorlanmaslik esa bazada hal qilinadi.
 */
export async function register(): Promise<void> {
  // Instrumentation edge runtime uchun ham chaqiriladi, bizga faqat Node kerak.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // DATABASE_URL bo'lmasa (masalan build paytida) rejalashtiruvchi kerak emas.
  if (!process.env.DATABASE_URL) return;

  // Onlayn demo'da Telegram hisoboti butunlay o'chiq (src/lib/demo.ts).
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return;

  const { startReportScheduler } = await import(
    "@/lib/services/report-scheduler"
  );

  startReportScheduler();
}
