/**
 * Do'kon vaqt mintaqasi bilan ishlash.
 *
 * Server UTC da ishlashi mumkin, hisobot esa "bugun" uchun bo'ladi - shuning
 * uchun kun chegarasi do'kon vaqtida hisoblanadi (StoreSettings.timezone).
 *
 * Bu modulda bazaga murojaat yo'q: sof funksiyalar, alohida sinaladi.
 */

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function zonedParts(timezone: string, date: Date): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    // Ba'zi muhitlarda yarim tun "24" bo'lib keladi.
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  };
}

/** Berilgan lahzada mintaqa UTC dan necha ms oldinda. */
function zoneOffsetMs(timezone: string, date: Date): number {
  const p = zonedParts(timezone, date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0, 0);
  // Sekundlarni tashlaganimiz uchun daqiqagacha yaxlitlaymiz.
  return asUtc - Math.floor(date.getTime() / 60000) * 60000;
}

/** Do'kon vaqtidagi sana kaliti: "YYYY-MM-DD". */
export function shopDateKey(timezone: string, at: Date = new Date()): string {
  const { year, month, day } = zonedParts(timezone, at);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Do'kon vaqtidagi joriy soat va daqiqa. */
export function shopClock(
  timezone: string,
  at: Date = new Date(),
): { hour: number; minute: number } {
  const { hour, minute } = zonedParts(timezone, at);
  return { hour, minute };
}

/**
 * Do'kon vaqtidagi bir kunning boshi va oxiri (UTC lahzalarida).
 * Offset o'sha kunning peshinida o'lchanadi - yozgi/qishki vaqt o'tishida
 * ham to'g'ri chiqadi.
 */
export function shopDayRange(
  timezone: string,
  at: Date = new Date(),
): { from: Date; to: Date; dateKey: string } {
  const { year, month, day } = zonedParts(timezone, at);
  const noonGuess = new Date(Date.UTC(year, month - 1, day, 12));
  const offset = zoneOffsetMs(timezone, noonGuess);

  const startUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offset;
  const endUtc = startUtc + 24 * 60 * 60 * 1000 - 1;

  return {
    from: new Date(startUtc),
    to: new Date(endUtc),
    dateKey: shopDateKey(timezone, at),
  };
}
