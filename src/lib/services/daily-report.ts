import "server-only";

import type { StoreSettings } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { shopDateKey, shopDayRange } from "@/lib/shop-time";
import {
  buildDebtMovement,
  buildSalesSummary,
  getLowStockProducts,
} from "@/lib/services/reports";
import { SETTINGS_ID } from "@/lib/services/settings";
import {
  escapeHtml,
  sendTelegramMessage,
  type TelegramResult,
} from "@/lib/services/telegram";

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  MIXED: "Aralash",
  DEBT: "Qarzga",
};

const TOP_PRODUCTS_IN_MESSAGE = 5;
const LOW_STOCK_IN_MESSAGE = 8;

/**
 * "20100.00" -> "20 100". Intl ishlatilmaydi: Node da uz-UZ lokali bo'lmasligi
 * mumkin, hisobot esa har doim bir xil ko'rinishi kerak.
 */
function formatAmount(value: string): string {
  const [whole, fraction = ""] = value.split(".");
  const negative = whole.startsWith("-");
  const digits = negative ? whole.slice(1) : whole;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const sign = negative ? "-" : "";
  return fraction === "" || fraction === "00"
    ? `${sign}${grouped}`
    : `${sign}${grouped},${fraction}`;
}

/** "2026-12-04" -> "04.12.2026" */
function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-");
  return `${day}.${month}.${year}`;
}

export type DailyReport = {
  dateKey: string;
  text: string;
  salesCount: number;
};

/** Bir kunlik hisobot matnini tayyorlaydi (Telegram HTML). */
export async function composeDailyReport(
  settings: StoreSettings,
  at: Date = new Date(),
): Promise<DailyReport> {
  const { from, to, dateKey } = shopDayRange(settings.timezone, at);

  const [summary, debts, lowStock] = await Promise.all([
    buildSalesSummary({ from, to, cashierId: null, includeCashiers: true }),
    buildDebtMovement(from, to),
    getLowStockProducts(LOW_STOCK_IN_MESSAGE),
  ]);

  const currency = escapeHtml(settings.currency);
  const amount = (value: string) => `${formatAmount(value)} ${currency}`;

  const lines: string[] = [];

  lines.push(`🧾 <b>${escapeHtml(settings.storeName)}</b> — kunlik hisobot`);
  lines.push(`📅 ${formatDateKey(dateKey)}`);
  lines.push("");

  if (summary.totals.salesCount === 0 && summary.returns.count === 0) {
    lines.push("Bugun sotuv bo'lmadi.");
  } else {
    lines.push(`💰 <b>Tushum:</b> ${amount(summary.totals.revenue)}`);
    lines.push(
      `🧮 Cheklar: ${summary.totals.salesCount} ta · o'rtacha ${amount(summary.totals.averageReceipt)}`,
    );
    lines.push(`📈 Taxminiy foyda: ${amount(summary.totals.profit)}`);
    if (summary.returns.count > 0) {
      lines.push(
        `↩️ Qaytarish: ${amount(summary.returns.amount)} (${summary.returns.count} ta) - tushumdan ayirilgan`,
      );
    }
    if (Number(summary.totals.discount) > 0) {
      lines.push(`🏷 Berilgan chegirma: ${amount(summary.totals.discount)}`);
    }

    lines.push("");
    lines.push("<b>To'lov turlari</b>");
    for (const row of summary.byPaymentType) {
      const label = PAYMENT_LABELS[row.paymentType] ?? row.paymentType;
      lines.push(`• ${label}: ${amount(row.amount)} (${row.count} chek)`);
    }

    lines.push("");
    lines.push("<b>Kassada</b>");
    lines.push(`• Naqd: ${amount(summary.tender.cash)}`);
    lines.push(`• Karta: ${amount(summary.tender.card)}`);
    lines.push(`• Qarzga yozildi: ${amount(summary.tender.debt)}`);

    if (summary.cashiers.length > 1) {
      lines.push("");
      lines.push("<b>Kassirlar</b>");
      for (const row of summary.cashiers) {
        lines.push(
          `• ${escapeHtml(row.name)}: ${amount(row.revenue)} (${row.count} chek)`,
        );
      }
    }
  }

  lines.push("");
  lines.push("<b>Qarz daftari</b>");
  lines.push(
    `• Bugun yozilgan qarz: ${amount(debts.addedAmount)} (${debts.addedCount} ta)`,
  );
  lines.push(
    `• Bugun to'langan: ${amount(debts.paidAmount)} (${debts.paidCount} ta)`,
  );
  lines.push(
    `• Umumiy qarz: ${amount(debts.outstandingAmount)} (${debts.outstandingCustomers} mijoz)`,
  );

  if (lowStock.length > 0) {
    lines.push("");
    lines.push("⚠️ <b>Kam qolgan tovarlar</b>");
    for (const product of lowStock) {
      lines.push(
        `• ${escapeHtml(product.name)} — ${product.stockQty} dona (min ${product.minStockAlert})`,
      );
    }
  }

  if (summary.topProducts.length > 0) {
    lines.push("");
    lines.push("<b>Eng ko'p sotilgan</b>");
    summary.topProducts.slice(0, TOP_PRODUCTS_IN_MESSAGE).forEach((row, index) => {
      lines.push(
        `${index + 1}. ${escapeHtml(row.name)} — ${row.quantity} dona`,
      );
    });
  }

  return {
    dateKey,
    text: lines.join("\n"),
    salesCount: summary.totals.salesCount,
  };
}

export type SendOutcome =
  | { status: "sent"; dateKey: string; salesCount: number }
  | { status: "failed"; dateKey: string; reason: string; retryable: boolean }
  | { status: "not-configured"; reason: string }
  | { status: "already-sent"; dateKey: string }
  | { status: "disabled" };

function readCredentials(
  settings: StoreSettings,
): { token: string; chatId: string } | { error: string } {
  const token = settings.telegramBotToken?.trim() ?? "";
  const chatId = settings.telegramChatId?.trim() ?? "";

  if (token === "" && chatId === "") {
    return { error: "Telegram bot tokeni va Chat ID sozlanmagan" };
  }
  if (token === "") return { error: "Telegram bot tokeni sozlanmagan" };
  if (chatId === "") return { error: "Telegram Chat ID sozlanmagan" };

  return { token, chatId };
}

/**
 * Hisobotni DARHOL yuboradi (qo'lda "Hozir yuborish" tugmasi uchun).
 *
 * Kunlik takrorlanmaslik hisoblagichiga TEGMAYDI: qo'lda yuborish har doim
 * ishlashi kerak, chunki kechqurun server o'chiq bo'lgan bo'lishi mumkin.
 */
export async function sendDailyReportNow(
  settings: StoreSettings,
  at: Date = new Date(),
): Promise<SendOutcome> {
  const credentials = readCredentials(settings);
  if ("error" in credentials) {
    return { status: "not-configured", reason: credentials.error };
  }

  const report = await composeDailyReport(settings, at);
  const result: TelegramResult = await sendTelegramMessage({
    token: credentials.token,
    chatId: credentials.chatId,
    text: report.text,
  });

  if (!result.ok) {
    return {
      status: "failed",
      dateKey: report.dateKey,
      reason: result.reason,
      retryable: result.retryable,
    };
  }

  return {
    status: "sent",
    dateKey: report.dateKey,
    salesCount: report.salesCount,
  };
}

/**
 * Avtomatik yuborish uchun bitta urinish.
 *
 * TAKRORLANMASLIK: kun avval ATOMAR ravishda "band qilinadi"
 * (`updateMany ... where lastAutoReportDate <> bugun`). Shunday qilinmasa,
 * ikki jarayon (yoki qayta ishga tushgan server) bir kunda ikki marta
 * yuborishi mumkin edi. Yuborish muvaffaqiyatsiz bo'lsa, bandlik qaytariladi -
 * shunda keyingi daqiqada qayta urinadi.
 */
export async function runAutoReport(at: Date = new Date()): Promise<SendOutcome> {
  const settings = await prisma.storeSettings.findUnique({
    where: { id: SETTINGS_ID },
  });

  if (!settings || !settings.autoReportEnabled) {
    return { status: "disabled" };
  }

  const credentials = readCredentials(settings);
  if ("error" in credentials) {
    return { status: "not-configured", reason: credentials.error };
  }

  const dateKey = shopDateKey(settings.timezone, at);
  const previousDateKey = settings.lastAutoReportDate;

  const claimed = await prisma.storeSettings.updateMany({
    where: {
      id: SETTINGS_ID,
      OR: [
        { lastAutoReportDate: null },
        { lastAutoReportDate: { not: dateKey } },
      ],
    },
    data: { lastAutoReportDate: dateKey },
  });

  if (claimed.count === 0) {
    return { status: "already-sent", dateKey };
  }

  // Bandlikni bo'shatamiz, aks holda bugun boshqa urinilmas edi.
  const releaseClaim = () =>
    prisma.storeSettings.updateMany({
      where: { id: SETTINGS_ID, lastAutoReportDate: dateKey },
      data: { lastAutoReportDate: previousDateKey },
    });

  let report: DailyReport;
  let result: TelegramResult;
  try {
    report = await composeDailyReport(settings, at);
    result = await sendTelegramMessage({
      token: credentials.token,
      chatId: credentials.chatId,
      text: report.text,
    });
  } catch (error) {
    await releaseClaim();
    throw error;
  }

  if (!result.ok) {
    await releaseClaim();

    return {
      status: "failed",
      dateKey,
      reason: result.reason,
      retryable: result.retryable,
    };
  }

  return { status: "sent", dateKey, salesCount: report.salesCount };
}
