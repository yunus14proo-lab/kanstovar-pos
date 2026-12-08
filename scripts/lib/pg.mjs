/** backup-db va migrate-from-neon uchun umumiy yordamchilar. */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parse } from "dotenv";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const BACKUPS = path.join(ROOT, "backups");
const DEFAULT_LOCAL = "postgresql://postgres:postgres@localhost:5432/kanstovar_pos";

export function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Lokal baza manzili. Onlayn manzil bo'lsa - to'xtaydi. */
export function localDatabaseUrl() {
  let value = process.env.DATABASE_URL;
  for (const file of [".env.local", ".env"]) {
    const full = path.join(ROOT, file);
    if (!value && existsSync(full)) value = parse(readFileSync(full, "utf8")).DATABASE_URL;
  }
  const url = new URL(value || DEFAULT_LOCAL);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error(
      `DATABASE_URL lokal bazaga qaramayapti (${url.hostname}). .env.local faylini tekshiring.`,
    );
  }
  return url;
}

export function databaseName(url) {
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Baza nomi noto'g'ri: "${name}"`);
  return name;
}

/** Ulanish ma'lumoti muhit orqali beriladi - parol buyruq satrida ko'rinmaydi. */
function pgEnv(url, database) {
  const env = {
    ...process.env,
    PGHOST: url.hostname.replace(/^\[|\]$/g, ""),
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: database ?? decodeURIComponent(url.pathname.slice(1)),
    PGCLIENTENCODING: "UTF8",
  };
  const sslmode = url.searchParams.get("sslmode");
  if (sslmode) env.PGSSLMODE = sslmode;
  return env;
}

/** pg_dump / pg_restore / psql: PG_BIN, PATH yoki Program Files\PostgreSQL. */
function findTool(name) {
  const exe = process.platform === "win32" ? `${name}.exe` : name;
  if (process.env.PG_BIN) return path.join(process.env.PG_BIN, exe);

  for (const base of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]]) {
    const dir = base && path.join(base, "PostgreSQL");
    if (!dir || !existsSync(dir)) continue;
    // Eng yangi versiya birinchi: yangi pg_dump eski serverni ham o'qiy oladi.
    for (const version of readdirSync(dir).sort((a, b) => Number(b) - Number(a))) {
      const candidate = path.join(dir, version, "bin", exe);
      if (existsSync(candidate)) return candidate;
    }
  }
  return exe;
}

export function run(tool, args, url, database) {
  const result = spawnSync(findTool(tool), args, {
    env: pgEnv(url, database),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error?.code === "ENOENT") {
    throw new Error(
      `${tool} topilmadi. PostgreSQL o'rnatilganini tekshiring yoki PG_BIN ga "bin" papkasini yozing.`,
    );
  }
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${tool} xatosi:\n${result.stderr.trim()}`);
  return result.stdout.trim();
}

export const sql = (url, query, database) =>
  run("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-At", "-c", query], url, database);

/** Dump faqat to'liq va o'qiladigan bo'lsa yakuniy nom oladi. */
export function dump(url, fileName, extraArgs = []) {
  mkdirSync(BACKUPS, { recursive: true });
  const file = path.join(BACKUPS, fileName);
  const partial = `${file}.part`;
  run("pg_dump", ["-Fc", "--no-owner", "--no-privileges", ...extraArgs, "-f", partial], url);
  run("pg_restore", ["--list", partial], url);
  renameSync(partial, file);
  return file;
}
