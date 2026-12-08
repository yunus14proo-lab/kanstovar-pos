/**
 * EAN-13 shtrix-kod yordamchilari.
 *
 * Shtrix-kodi bo'lmagan (masalan, qadoqsiz) tovarlar uchun GS1 ning ichki
 * foydalanish diapazonidagi "200" prefiksi bilan kod generatsiya qilinadi.
 * Bu kodlar faqat do'kon ichida ishlaydi va global registrda band emas.
 */

export const INTERNAL_BARCODE_PREFIX = "200";
export const EAN13_LENGTH = 13;

const DIGITS_ONLY = /^\d+$/;

/**
 * EAN-13 nazorat raqamini hisoblaydi (oxirgi 13-raqam).
 * Algoritm: chapdan 1,3,5,... pozitsiyalar x1, 2,4,6,... pozitsiyalar x3;
 * yig'indini 10 ga to'ldirib yetadigan son — nazorat raqami.
 */
export function calcEan13CheckDigit(first12Digits: string): number {
  if (first12Digits.length !== 12 || !DIGITS_ONLY.test(first12Digits)) {
    throw new Error(
      `EAN-13 nazorat raqami uchun aniq 12 ta raqam kerak, keldi: "${first12Digits}"`,
    );
  }

  let total = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = first12Digits.charCodeAt(i) - 48;
    total += i % 2 === 0 ? digit : digit * 3;
  }

  return (10 - (total % 10)) % 10;
}

/** 12 raqamdan to'liq, valid 13 xonali EAN-13 yasaydi. */
export function completeEan13(first12Digits: string): string {
  return `${first12Digits}${calcEan13CheckDigit(first12Digits)}`;
}

/** Kod valid EAN-13 ekanini (uzunlik + nazorat raqami) tekshiradi. */
export function isValidEan13(code: string): boolean {
  if (code.length !== EAN13_LENGTH || !DIGITS_ONLY.test(code)) {
    return false;
  }

  const checkDigit = code.charCodeAt(12) - 48;
  return calcEan13CheckDigit(code.slice(0, 12)) === checkDigit;
}

/** Kod bizning ichki ("200" prefiksli) kodimizmi? */
export function isInternalBarcode(code: string): boolean {
  return code.startsWith(INTERNAL_BARCODE_PREFIX) && isValidEan13(code);
}

function randomDigits(length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += Math.floor(Math.random() * 10).toString();
  }
  return out;
}

/**
 * Ichki EAN-13 shtrix-kod generatsiya qiladi: "200" + 9 raqam + nazorat raqami.
 *
 * @param sequence Ketma-ket raqam berilsa (masalan, tovar tartib raqami),
 *   kod deterministik bo'ladi; berilmasa — tasodifiy 9 raqam ishlatiladi.
 */
export function generateInternalBarcode(sequence?: number): string {
  const bodyLength = 12 - INTERNAL_BARCODE_PREFIX.length; // 9

  let body: string;
  if (sequence === undefined) {
    body = randomDigits(bodyLength);
  } else {
    if (!Number.isInteger(sequence) || sequence < 0) {
      throw new Error("sequence butun va manfiy bo'lmagan son bo'lishi kerak");
    }
    body = String(sequence).padStart(bodyLength, "0");
    if (body.length > bodyLength) {
      throw new Error(
        `sequence juda katta: maksimum ${"9".repeat(bodyLength)} gacha`,
      );
    }
  }

  return completeEan13(`${INTERNAL_BARCODE_PREFIX}${body}`);
}

/**
 * Bazada band bo'lmagan ichki shtrix-kod topadi.
 * `exists` — kodni bazadan tekshiruvchi funksiya.
 */
export async function generateUniqueInternalBarcode(
  exists: (code: string) => Promise<boolean>,
  maxAttempts = 15,
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = generateInternalBarcode();
    if (!(await exists(candidate))) {
      return candidate;
    }
  }

  throw new Error(
    `${maxAttempts} urinishdan keyin ham bo'sh ichki shtrix-kod topilmadi`,
  );
}

/** Foydalanuvchi kiritgan shtrix-kodni tozalaydi (bo'shliq/chiziqchalarni olib tashlaydi). */
export function normalizeBarcode(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}
