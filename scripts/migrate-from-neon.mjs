/**
 * Onlayn (Neon) bazadagi ma'lumotni lokal PostgreSQL ga ko'chiradi.
 *
 * Hech narsa o'chirilmaydi:
 *   1. Neon faqat O'QILADI (dump backups/ ga saqlanadi);
 *   2. dump YANGI vaqtinchalik bazaga tiklanadi va qatorlar soni solishtiriladi;
 *   3. faqat hammasi mos kelsa, eski lokal baza "..._eski_<vaqt>" deb qayta
 *      nomlanadi va yangisi uning o'rnini oladi.
 */
import { createInterface } from "node:readline/promises";

import { databaseName, dump, localDatabaseUrl, run, sql, timestamp } from "./lib/pg.mjs";

const COUNTS = `
  SELECT table_name || '=' || (xpath('/row/c/text()',
           query_to_xml(format('SELECT count(*) AS c FROM public.%I', table_name), false, true, '')))[1]::text
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  ORDER BY table_name`;

async function main() {
  const local = localDatabaseUrl();
  const target = databaseName(local);

  const appRunning = await fetch("http://127.0.0.1:3000", { signal: AbortSignal.timeout(2000) })
    .then(() => true, () => false);
  if (appRunning) throw new Error("Kassa ishlab turibdi. Avval scripts\\stop-pos.bat ni bosing.");

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer =
      process.env.NEON_DATABASE_URL ||
      (await rl.question("Neon DATABASE_URL ni joylashtiring va Enter bosing:\n> "));
    const source = new URL(answer.trim().replace(/^"|"$/g, ""));
    // pg_dump pooler orqali emas, to'g'ridan-to'g'ri ulanishi kerak.
    source.hostname = source.hostname.replace("-pooler.", ".");
    source.searchParams.delete("schema");
    if (["localhost", "127.0.0.1"].includes(source.hostname)) {
      throw new Error("Manba sifatida onlayn baza manzili kerak.");
    }

    const stamp = timestamp();
    console.log(`\n[1/4] ${source.hostname} dan nusxa olinmoqda...`);
    const file = dump(source, `neon_${stamp}.dump`, ["--schema=public"]);
    const sourceCounts = sql(source, COUNTS);
    console.log(`      saqlandi: ${file}`);

    const temp = `${target}_yangi_${stamp}`;
    console.log(`[2/4] vaqtinchalik "${temp}" bazasiga tiklanmoqda...`);
    sql(local, `CREATE DATABASE "${temp}"`, "postgres");
    // Dumpda "CREATE SCHEMA public" bo'lsa, yangi bazadagi bo'shini olib tashlaymiz.
    if (/ SCHEMA - public /.test(run("pg_restore", ["--list", file], local))) {
      sql(local, "DROP SCHEMA public", temp);
    }
    run("pg_restore", ["--exit-on-error", "--no-owner", "--no-privileges", "-d", temp, file], local, temp);

    console.log("[3/4] qatorlar soni solishtirilmoqda...");
    const restored = sql(local, COUNTS, temp);
    console.log(restored.replace(/^/gm, "      "));
    if (restored !== sourceCounts) {
      throw new Error(
        `Sonlar mos kelmadi - lokal "${target}" bazasiga tegilmadi.\nNeon:\n${sourceCounts}\n` +
          "Ko'chirish paytida onlayn kassada savdo qilinmasin va qayta urinib ko'ring.",
      );
    }

    console.log("[4/4] baza almashtirilmoqda...");
    const exists = sql(local, `SELECT 1 FROM pg_database WHERE datname = '${target}'`, "postgres") === "1";
    const old = `${target}_eski_${stamp}`;
    if (exists) {
      const rows = sql(local, COUNTS, target)
        .split("\n")
        .filter((line) => line && !line.startsWith("_") && !line.endsWith("=0"));
      if (rows.length > 0) {
        console.log(`\nLokal "${target}" bazasida ma'lumot bor:\n  ${rows.join("\n  ")}`);
        console.log(`U o'chirilmaydi - "${old}" deb qayta nomlanadi.`);
        const confirm = await rl.question("Neon ma'lumotiga almashtirilsinmi? (HA deb yozing): ");
        if (confirm.trim() !== "HA") {
          console.log(`Bekor qilindi. Neon nusxasi "${temp}" bazasida turibdi.`);
          return;
        }
        dump(local, `${target}_almashtirishdan_oldin_${stamp}.dump`);
      }
      sql(local, `ALTER DATABASE "${target}" RENAME TO "${old}"`, "postgres");
    }
    try {
      sql(local, `ALTER DATABASE "${temp}" RENAME TO "${target}"`, "postgres");
    } catch (error) {
      if (exists) sql(local, `ALTER DATABASE "${old}" RENAME TO "${target}"`, "postgres");
      throw error;
    }

    console.log(`\nTAYYOR. Ma'lumot "${target}" bazasiga ko'chirildi.`);
    if (exists) console.log(`Oldingi lokal baza: "${old}"`);
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`\nXATO: ${error.message}`);
  process.exitCode = 1;
});
