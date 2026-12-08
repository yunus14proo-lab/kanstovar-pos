import { isValidEan13, normalizeBarcode } from "@/lib/barcode";

/**
 * Bluetooth/USB shtrix-kod skanerlari klaviatura (HID) sifatida ulanadi:
 * kodni juda tez terib, oxirida Enter yuboradi.
 *
 * IKKI SKANER MUAMMOSI. Operatsion tizim ikki klaviaturani bitta tugma
 * oqimiga qo'shib beradi, qaysi belgi qaysi qurilmadan kelganini ajratib
 * bo'lmaydi (buning uchun WebHID kerak, u esa har bir qurilmaga alohida
 * ruxsat so'raydi va faqat Chromium'da ishlaydi). Shuning uchun bu modul
 * ikki darajali himoya qiladi:
 *
 *  1. NAVBAT. Yopilgan har bir kod navbatga tushadi va ketma-ket qayta
 *     ishlanadi. Ya'ni birinchi kod bo'yicha so'rov ketayotganda kelgan
 *     ikkinchi skanerlash YO'QOLMAYDI (eng ko'p uchraydigan nosozlik shu).
 *  2. TIKLASH. Agar ikki kod qo'shilib ketgan bo'lsa (26 raqam), uni ikkiga
 *     ajratishga harakat qiladi: ketma-ket ("AAA...BBB...") yoki navbatma-navbat
 *     ("ABABAB..."). Faqat ikkala yarmi ham haqiqiy EAN-13 bo'lsa qabul qiladi.
 */

export type ScanConfig = {
  /** Shundan qisqa kodlar e'tiborga olinmaydi (tasodifiy tugma bosilishi). */
  minLength: number;
  /** Shundan uzun bufer buzilgan deb hisoblanadi va tozalanadi. */
  maxLength: number;
  /** Belgilar orasidagi tanaffus shundan katta bo'lsa - yangi seriya. */
  burstGapMs: number;
  /** Enter kelmasa, oxirgi belgidan shu vaqt o'tgach bufer yopiladi. */
  idleFlushMs: number;
};

export const DEFAULT_SCAN_CONFIG: ScanConfig = {
  minLength: 6,
  maxLength: 40,
  burstGapMs: 150,
  idleFlushMs: 250,
};

/** Skanerdan kelishi mumkin bo'lgan belgilar (raqam va bir nechta ajratuvchi). */
const SCANNABLE_CHAR = /^[0-9A-Za-z\-_]$/;

export function isScannableChar(key: string): boolean {
  return key.length === 1 && SCANNABLE_CHAR.test(key);
}

export type ScanBuffer = {
  /** Belgi qo'shadi. Yangi seriya boshlangan bo'lsa, bufer avval tozalanadi. */
  pushChar: (char: string, now: number) => void;
  /** Enter kelganda buferni yopadi va kodni qaytaradi (yoki null). */
  commit: (now: number) => string | null;
  /** Taymer chaqiradi: Enter kelmasa buferni majburan yopadi. */
  flushIfIdle: (now: number) => string | null;
  reset: () => void;
  /** Hozirgi bufer (ekranda ko'rsatish uchun). */
  peek: () => string;
};

export function createScanBuffer(
  config: ScanConfig = DEFAULT_SCAN_CONFIG,
): ScanBuffer {
  let chars = "";
  let lastCharAt = 0;

  const take = (): string | null => {
    const code = normalizeBarcode(chars);
    chars = "";
    lastCharAt = 0;
    return code.length >= config.minLength ? code : null;
  };

  return {
    pushChar(char, now) {
      // Oldingi belgidan ko'p vaqt o'tgan bo'lsa - bu yangi skanerlash.
      if (chars !== "" && now - lastCharAt > config.burstGapMs) {
        chars = "";
      }

      chars += char;
      lastCharAt = now;

      // Bufer haddan tashqari uzayib ketdi: buzilgan oqim, tozalaymiz.
      if (chars.length > config.maxLength) {
        chars = chars.slice(-config.maxLength);
      }
    },

    commit() {
      return take();
    },

    flushIfIdle(now) {
      if (chars === "") return null;
      if (now - lastCharAt < config.idleFlushMs) return null;
      return take();
    },

    reset() {
      chars = "";
      lastCharAt = 0;
    },

    peek() {
      return chars;
    },
  };
}

/**
 * Qo'shilib ketgan koddan ikki haqiqiy EAN-13 ajratishga harakat qiladi.
 * Faqat ikkala yarmi ham nazorat raqamidan o'tsa qaytaradi - shuning uchun
 * tasodifiy "muvaffaqiyat" ehtimoli juda kichik (har bir yarmi uchun 1/10).
 */
export function recoverScanPair(code: string): [string, string] | null {
  if (code.length !== 26 || !/^\d{26}$/.test(code)) return null;

  // 1) Ketma-ket: skaner A to'liq yozdi, keyin B (Enter yo'qolgan).
  const first = code.slice(0, 13);
  const second = code.slice(13);
  if (isValidEan13(first) && isValidEan13(second)) {
    return [first, second];
  }

  // 2) Navbatma-navbat: ikki skaner bir vaqtda yozgan.
  let even = "";
  let odd = "";
  for (let i = 0; i < code.length; i += 1) {
    if (i % 2 === 0) even += code[i];
    else odd += code[i];
  }
  if (isValidEan13(even) && isValidEan13(odd)) {
    return [even, odd];
  }

  return null;
}

/**
 * Kodni qayta ishlashdan oldin tekshiradigan variantlar ro'yxati.
 * Birinchi element - kodning o'zi, keyin tiklangan juftlik (bo'lsa).
 */
export function scanCandidates(code: string): string[] {
  const pair = recoverScanPair(code);
  return pair ? [code, ...pair] : [code];
}

/** Qo'lda kiritilgan matn shtrix-kodga o'xshaydimi? */
export function looksLikeBarcode(
  raw: string,
  config: ScanConfig = DEFAULT_SCAN_CONFIG,
): boolean {
  const code = normalizeBarcode(raw);
  return code.length >= config.minLength && /^\d+$/.test(code);
}
