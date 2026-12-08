/**
 * Onlayn demo rejimi.
 *
 * Bitta muhit o'zgaruvchisi: `NEXT_PUBLIC_DEMO_MODE=true`. `NEXT_PUBLIC_`
 * prefiksi tufayli u build paytida ham server, ham brauzer kodiga bir xil
 * qiymat bilan yoziladi - shuning uchun server va interfeys "demo yoki yo'q"
 * masalasida hech qachon kelishmay qolmaydi.
 *
 * Mijoz do'konining `.env` ida bu o'zgaruvchi YO'Q - u yerda ilova
 * avvalgidek, to'liq ishlaydi.
 *
 * Demo'da nima o'zgaradi:
 *   - Telegram hisoboti butunlay o'chiq (token kiritib bo'lmaydi, yuborilmaydi,
 *     avtomatik rejalashtiruvchi ishga tushmaydi) - PIN-kodlar ochiq bo'lgani
 *     uchun begona odam o'z botini ulab qo'ymasin;
 *   - yuqorida "DEMO" yozuvi, kirish ekranida PIN-kodlar va tez kirish;
 *   - `/api/demo/reset` orqali bazani har kecha asl holiga qaytarish.
 */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/** Demo'dagi xodimlar - kirish ekranida ochiq ko'rsatiladi. */
export const DEMO_USERS = [
  { name: "Administrator", pinCode: "1111", role: "ADMIN" },
  { name: "Kassir", pinCode: "2222", role: "CASHIER" },
] as const;
