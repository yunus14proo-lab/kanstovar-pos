import "server-only";

/**
 * Juda oddiy, xotiradagi urinishlar hisoblagichi.
 *
 * CHEKLOVLAR (bilib ishlatish kerak):
 *  - server qayta ishga tushsa nolga qaytadi;
 *  - har bir jarayon uchun alohida, ya'ni bir nechta instansiyada umumiy emas.
 *
 * Bitta do'kondagi lokal kassa uchun shu yetarli. Bir nechta serverli muhitda
 * Redis yoki shunga o'xshash umumiy saqlash kerak bo'ladi.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Vaqti o'tgan yozuvlarni tozalaydi (xotira o'smasligi uchun). */
function sweep(now: number) {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export function consumeAttempt(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  existing.count += 1;

  if (existing.count > limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: limit - existing.count,
    retryAfterSeconds: 0,
  };
}

/** Muvaffaqiyatli kirishdan keyin hisoblagichni tozalaydi. */
export function resetAttempts(key: string) {
  buckets.delete(key);
}
