import "server-only";

import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/**
 * Kassa sessiyasi: imzolangan (HMAC-SHA256) httpOnly cookie.
 *
 * Cookie ichida faqat `userId` va amal qilish muddati bor — maxfiy ma'lumot
 * emas, lekin imzo tufayli uni soxtalashtirib bo'lmaydi. PIN-kod cookie ga
 * HECH QACHON yozilmaydi.
 *
 * Nega tashqi kutubxona emas: bitta do'kon ichidagi lokal tizim uchun imzo
 * yetarli, qo'shimcha bog'liqlik kerak emas. Agar cookie tarkibini ham
 * yashirish kerak bo'lsa, iron-session kabi shifrlangan sessiyaga o'tish mumkin.
 */

export const SESSION_COOKIE = "kpos_session";

/** Bir smena uzunligi. */
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export type SessionPayload = {
  /** User.id */
  uid: string;
  /** Unix sekund — qachon tugaydi */
  exp: number;
};

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET o'rnatilmagan yoki juda qisqa (kamida 32 belgi). " +
        "`.env` faylini tekshiring.",
    );
  }

  return secret;
}

function sign(data: string): string {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}

function encodePayload(payload: SessionPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

/** Imzolangan cookie qiymatini yasaydi. */
export function createSessionToken(userId: string): {
  token: string;
  expiresAt: Date;
} {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const body = encodePayload({ uid: userId, exp });

  return {
    token: `${body}.${sign(body)}`,
    expiresAt: new Date(exp * 1000),
  };
}

/**
 * Cookie qiymatini tekshiradi. Imzo mos kelmasa yoki muddati o'tgan bo'lsa,
 * `null` qaytaradi (sababini oshkor qilmaydi).
 */
export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);

  const expected = Buffer.from(sign(body), "utf8");
  const provided = Buffer.from(signature, "utf8");

  // Uzunlik farq qilsa timingSafeEqual xato beradi, shuning uchun avval tekshiramiz.
  if (expected.length !== provided.length) return null;
  if (!timingSafeEqual(expected, provided)) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    typeof (payload as SessionPayload).uid !== "string" ||
    typeof (payload as SessionPayload).exp !== "number"
  ) {
    return null;
  }

  const session = payload as SessionPayload;
  if (session.exp * 1000 <= Date.now()) return null;

  return session;
}

/** Cookie sozlamalari (login va logout da bir xil bo'lishi shart). */
export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    // Lokal kassa HTTP orqali ishlashi mumkin, shuning uchun faqat prodda majburiy.
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}

/** Test/diagnostika uchun tasodifiy kalit. */
export function generateSecret(): string {
  return randomBytes(48).toString("base64url");
}
