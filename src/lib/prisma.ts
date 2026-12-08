import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

/**
 * Prisma Client (ORM 7) — `@prisma/adapter-pg` driver adapteri bilan.
 *
 * Next.js dev rejimida HMR har bir saqlashda modulni qayta yuklaydi, shuning
 * uchun klientni `globalThis` da keshlaymiz — aks holda har bir o'zgarishda
 * yangi connection pool ochilib, PostgreSQL ulanishlari tugab qoladi.
 */
function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL o'rnatilmagan. `.env` faylida PostgreSQL ulanish satrini ko'rsating.",
    );
  }

  // Ulanish puli ataylab ochiq ko'rsatilgan: Neon/Supabase kabi uzoq
  // bazalarda har bir so'rov 200-400 ms oladi, tranzaksiya esa ulanishni
  // bir necha soniya ushlab turadi. Pul kichik bo'lsa, parallel sotuvlar
  // bir-birini kutib P2028 ("Unable to start a transaction in the given
  // time") xatosiga olib keladi.
  const adapter = new PrismaPg({
    connectionString,
    max: Number(process.env.DB_POOL_MAX ?? 10),
    // Neon kabi "uxlaydigan" baza uyg'onishi 10 soniyadan oshishi mumkin.
    connectionTimeoutMillis: 20_000,
    idleTimeoutMillis: 30_000,
  });

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });
}

type PrismaClientSingleton = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClientSingleton;
};

export const prisma: PrismaClientSingleton =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
