export { cn } from "cn";

/**
 * Pul formati: "12 500" (valyuta belgisi alohida qo'shiladi, chunki u
 * `store_settings.currency` dan keladi).
 */
export function formatAmount(value: string | number): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "0";
  return new Intl.NumberFormat("uz-UZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
}

/** "12 500 so'm" */
export function formatMoney(value: string | number, currency = "so'm"): string {
  return `${formatAmount(value)} ${currency}`;
}

/** Sana/vaqtni o'zbekcha ko'rinishda */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("uz-UZ", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}
