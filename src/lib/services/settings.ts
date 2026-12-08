import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const SETTINGS_ID = "default";

/** Sozlamalarni oladi, bo'lmasa yaratadi (singleton yozuv). */
export async function getOrCreateSettings(
  client: Prisma.TransactionClient | typeof prisma = prisma,
) {
  return client.storeSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID },
    update: {},
  });
}
