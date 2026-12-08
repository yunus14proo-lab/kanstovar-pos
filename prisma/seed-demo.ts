/**
 * Demo bazasini qo'lda asl holiga qaytarish.
 *
 *   npm run demo:reset            - oddiy (7 kundan eski chek bo'lsa to'xtaydi)
 *   npm run demo:reset -- --force - eski cheklar bo'lsa ham tozalaydi
 *
 * DIQQAT: DATABASE_URL dagi BAZANI TO'LIQ TOZALAYDI. Faqat demo uchun
 * ochilgan alohida bazada ishlating. Ishga tushishi uchun muhitda
 * NEXT_PUBLIC_DEMO_MODE=true bo'lishi shart.
 */
import "./load-env";

import { prisma } from "../src/lib/prisma";
import {
  DemoResetRefused,
  resetDemoDatabase,
} from "../src/lib/services/demo-reset";

async function main() {
  const force = process.argv.includes("--force");

  const url = process.env.DATABASE_URL;
  const host = url ? new URL(url).host : "(DATABASE_URL yo'q)";
  console.log(`Demo bazasi tozalanmoqda: ${host}${force ? " (--force)" : ""}`);

  const summary = await resetDemoDatabase({ force });
  console.log("Tayyor:", summary);
}

main()
  .catch((error) => {
    if (error instanceof DemoResetRefused) {
      console.error(`To'xtatildi: ${error.message}`);
    } else {
      console.error("Xato:", error);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
