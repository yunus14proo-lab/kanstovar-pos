// Prisma ORM 7 konfiguratsiyasi.
// Ulanish satrlari .env.local / .env dan o'qiladi (prisma/load-env.ts).
import "./prisma/load-env";

import { defineConfig } from "prisma/config";

/**
 * Migratsiyalar uchun to'g'ridan-to'g'ri (pooler'siz) ulanish afzal.
 * Neon, Supabase va shunga o'xshash xizmatlarda pooled URL (`-pooler`)
 * ustida `prisma migrate` prepared statement xatolari berishi mumkin.
 *
 * Shuning uchun: `DIRECT_URL` bo'lsa — migratsiya shundan foydalanadi,
 * bo'lmasa `DATABASE_URL` ishlatiladi. Ilovaning o'zi esa har doim
 * `DATABASE_URL` (pooled) orqali ishlaydi — `src/lib/prisma.ts`.
 */
const migrationUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: migrationUrl,
  },
});
