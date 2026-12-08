import type { NextRequest } from "next/server";

import type { Prisma } from "@/generated/prisma/client";
import { handleApiError, ok, readJsonBody } from "@/lib/api";
import { requireAdmin, requireUser } from "@/lib/auth-guard";
import { IS_DEMO } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { receiptWidthFromLabel } from "@/lib/receipt-width";
import { serializeStoreSettings } from "@/lib/serializers";
import { getOrCreateSettings, SETTINGS_ID } from "@/lib/services/settings";
import { storeSettingsUpdateSchema } from "@/lib/validators";

/**
 * GET /api/settings — singleton sozlamalar (bo'lmasa yaratiladi).
 *
 * Telegram bot tokeni faqat ADMIN ga qaytariladi: kassirga u kerak emas,
 * token esa do'kon nomidan xabar yuborish huquqini beradi.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const settings = await getOrCreateSettings();

    return ok(
      serializeStoreSettings(settings, {
        // Demo'da admin PIN-kodi ochiq - token hech kimga qaytarilmaydi.
        includeSecrets: user.role === "ADMIN" && !IS_DEMO,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

/** PATCH /api/settings */
export async function PATCH(request: NextRequest) {
  try {
    // Do'kon sozlamalari - butun tizimga ta'sir qiladi, shuning uchun ADMIN.
    await requireAdmin();

    const body = await readJsonBody(request);
    const input = storeSettingsUpdateSchema.parse(body);

    const data: Prisma.StoreSettingsUpdateInput = {};
    if (input.storeName !== undefined) data.storeName = input.storeName;
    if (input.address !== undefined) data.address = input.address;
    if (input.phone !== undefined) data.phone = input.phone;
    if (input.receiptFooter !== undefined) {
      data.receiptFooter = input.receiptFooter;
    }
    if (input.currency !== undefined) data.currency = input.currency;
    if (input.receiptWidth !== undefined) {
      data.receiptWidth = receiptWidthFromLabel(input.receiptWidth);
    }
    if (input.telegramBotToken !== undefined) {
      data.telegramBotToken = input.telegramBotToken;
    }
    if (input.telegramChatId !== undefined) {
      data.telegramChatId = input.telegramChatId;
    }
    if (input.allowNegativeStock !== undefined) {
      data.allowNegativeStock = input.allowNegativeStock;
    }
    if (input.autoReportEnabled !== undefined) {
      data.autoReportEnabled = input.autoReportEnabled;
    }
    if (input.autoReportHour !== undefined) {
      data.autoReportHour = input.autoReportHour;
    }
    if (input.autoReportMinute !== undefined) {
      data.autoReportMinute = input.autoReportMinute;
    }
    if (input.timezone !== undefined) {
      data.timezone = input.timezone;
    }

    // Demo'da Telegram sozlamalari e'tiborga olinmaydi: PIN-kodlar ochiq,
    // begona odam o'z botini ulab, demo nomidan xabar yuborishi mumkin edi.
    // Qolgan sozlamalar (do'kon nomi, chek) o'zgaradi - baza har kecha
    // asl holiga qaytariladi.
    if (IS_DEMO) {
      delete data.telegramBotToken;
      delete data.telegramChatId;
      delete data.autoReportEnabled;
      delete data.autoReportHour;
      delete data.autoReportMinute;
      delete data.timezone;
    }

    const settings = await prisma.storeSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...data } as Prisma.StoreSettingsCreateInput,
      update: data,
    });

    // PATCH faqat ADMIN uchun, shuning uchun tokenni qaytarish xavfsiz
    // (demo'dan tashqari).
    return ok(serializeStoreSettings(settings, { includeSecrets: !IS_DEMO }));
  } catch (error) {
    return handleApiError(error);
  }
}
