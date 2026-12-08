/**
 * Prisma CLI va seed skriptlari uchun env yuklash - Next.js bilan bir xil
 * ustunlik: muhit o'zgaruvchisi > .env.local > .env.
 *
 * Muhim: .env.local o'z DATABASE_URL ini bersa, .env dagi DIRECT_URL
 * olinmaydi. Aks holda ilova lokal bazada ishlab, migratsiya esa jimgina
 * .env dagi onlayn bazaga ketib qolardi.
 */
import { existsSync, readFileSync } from "node:fs";

import { config, parse } from "dotenv";

const local = existsSync(".env.local")
  ? parse(readFileSync(".env.local", "utf8"))
  : {};
const skipRemoteDirectUrl =
  Boolean(local.DATABASE_URL) && !local.DIRECT_URL && !process.env.DIRECT_URL;

config({ path: [".env.local", ".env"], quiet: true });

if (skipRemoteDirectUrl) delete process.env.DIRECT_URL;
