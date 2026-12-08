import "server-only";

import { MovementType, UnitType } from "@/generated/prisma/enums";
import { completeEan13, generateInternalBarcode } from "@/lib/barcode";
import { DEMO_USERS, IS_DEMO } from "@/lib/demo";
import { money } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { createSale, registerDebtPayment } from "@/lib/services/sales";
import { SETTINGS_ID } from "@/lib/services/settings";
import { saleCreateSchema } from "@/lib/validators";

/**
 * Onlayn demo bazasini asl holiga qaytarish: hamma jadvallarni tozalab,
 * demo ma'lumotlarini qaytadan yozadi.
 *
 * BU FUNKSIYA BAZADAGI BARCHA MA'LUMOTNI O'CHIRADI. Shuning uchun uch qavat
 * himoya bor:
 *
 *   1. Faqat `NEXT_PUBLIC_DEMO_MODE=true` bo'lganda ishlaydi. Mijoz
 *      do'konining `.env` ida bu o'zgaruvchi yo'q.
 *   2. Bazada 7 kundan eski sotuv bo'lsa - to'xtaydi. Demo bazasi har kecha
 *      tozalanadi, unda bunday eski chek bo'lmaydi; bo'lsa, bu haqiqiy
 *      do'kon bazasiga o'xshaydi (masalan, kimdir demo bayrog'ini adashib
 *      haqiqiy `.env` ga qo'yib yuborgan). Faqat CLI `--force` bilan o'tadi.
 *   3. HTTP orqali faqat maxfiy kalit (`CRON_SECRET`) bilan chaqiriladi
 *      (`/api/demo/reset`).
 */

const MAX_DEMO_DATA_AGE_DAYS = 7;

export class DemoResetRefused extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DemoResetRefused";
  }
}

type DemoProduct = {
  name: string;
  category: string;
  costPrice: string;
  sellPrice: string;
  stockQty: number;
  minStockAlert: number;
  unitType?: UnitType;
  packSize?: number;
  /** Zavod shtrix-kodi (12 raqam). Berilmasa - ichki "200..." kod. */
  barcode12?: string;
};

/** Demo tovarlari - kanstovar do'koni uchun tipik assortiment. */
const DEMO_PRODUCTS: DemoProduct[] = [
  { name: "Ruchka ko'k (Cello Finegrip)", category: "Yozuv qurollari", costPrice: "1200.00", sellPrice: "2000.00", stockQty: 240, minStockAlert: 50, barcode12: "487001000001" },
  { name: "Ruchka qora (Cello Finegrip)", category: "Yozuv qurollari", costPrice: "1200.00", sellPrice: "2000.00", stockQty: 180, minStockAlert: 50, barcode12: "487001000002" },
  { name: "Gel ruchka (0.5 mm, ko'k)", category: "Yozuv qurollari", costPrice: "2800.00", sellPrice: "4500.00", stockQty: 120, minStockAlert: 30, barcode12: "487001000004" },
  { name: "Qalam HB (Koh-i-Noor)", category: "Yozuv qurollari", costPrice: "1500.00", sellPrice: "2500.00", stockQty: 200, minStockAlert: 40, barcode12: "487001000005" },
  { name: "O'chirg'ich (oq, kichik)", category: "Yozuv qurollari", costPrice: "900.00", sellPrice: "1500.00", stockQty: 150, minStockAlert: 40 },
  { name: "Qalamtarosh (metall)", category: "Yozuv qurollari", costPrice: "1800.00", sellPrice: "3000.00", stockQty: 80, minStockAlert: 20 },
  { name: "Daftar 12 varaq (katak)", category: "Daftarlar", costPrice: "1100.00", sellPrice: "1800.00", stockQty: 500, minStockAlert: 100, barcode12: "487003000001" },
  { name: "Daftar 48 varaq (chiziqli)", category: "Daftarlar", costPrice: "4200.00", sellPrice: "6500.00", stockQty: 220, minStockAlert: 50, barcode12: "487003000002" },
  { name: "Bloknot A6 (spiralli)", category: "Daftarlar", costPrice: "6000.00", sellPrice: "9500.00", stockQty: 45, minStockAlert: 10 },
  { name: "A4 qog'oz (500 varaq)", category: "Qog'oz", costPrice: "48000.00", sellPrice: "65000.00", stockQty: 25, minStockAlert: 5, unitType: UnitType.PACK, packSize: 500, barcode12: "487004000001" },
  { name: "Chizg'ich 30 sm (plastik)", category: "O'lchov asboblari", costPrice: "2200.00", sellPrice: "3500.00", stockQty: 70, minStockAlert: 15 },
  { name: "Yelim-qalam PVA 15 g", category: "Yelim va skotch", costPrice: "3200.00", sellPrice: "5000.00", stockQty: 95, minStockAlert: 20 },
  { name: "Skotch shaffof 48 mm", category: "Yelim va skotch", costPrice: "6500.00", sellPrice: "10000.00", stockQty: 50, minStockAlert: 10 },
  { name: "Flomaster 12 rang", category: "Rasm chizish", costPrice: "13000.00", sellPrice: "20000.00", stockQty: 22, minStockAlert: 6, unitType: UnitType.PACK, packSize: 12 },
  // Ataylab kam qoldiq - "Kam qolganlar" va ogohlantirishni ko'rsatish uchun.
  { name: "Plastilin 10 rang", category: "Rasm chizish", costPrice: "9500.00", sellPrice: "15000.00", stockQty: 3, minStockAlert: 6, unitType: UnitType.PACK, packSize: 10 },
];

/**
 * Demo mijozlari. Telefon raqamlari ataylab haqiqiy bo'lmaydigan
 * ko'rinishda (`+998 00 ...`) - ochiq saytda tasodifan kimningdir haqiqiy
 * raqami chiqib qolmasin.
 */
const DEMO_CUSTOMERS = [
  { fullName: "Demo mijoz: Akmal", phone: "+998 00 000 00 01", notes: "Namuna mijoz - qarz bilan" },
  { fullName: "Demo mijoz: Dilnoza", phone: "+998 00 000 00 02", notes: "Namuna mijoz" },
  { fullName: "Demo mijoz: Ofis", phone: "+998 00 000 00 03", notes: "Namuna mijoz - ofis xaridlari" },
];

export type DemoResetSummary = {
  products: number;
  users: number;
  customers: number;
  sales: number;
  resetAt: string;
};

async function assertLooksLikeDemoDatabase(): Promise<void> {
  const threshold = new Date(
    Date.now() - MAX_DEMO_DATA_AGE_DAYS * 24 * 60 * 60 * 1000,
  );

  const oldSale = await prisma.sale.findFirst({
    where: { createdAt: { lt: threshold } },
    select: { receiptNumber: true, createdAt: true },
  });

  if (oldSale) {
    throw new DemoResetRefused(
      `Bazada ${MAX_DEMO_DATA_AGE_DAYS} kundan eski chek bor (#${oldSale.receiptNumber}, ` +
        `${oldSale.createdAt.toISOString().slice(0, 10)}). Bu demo bazaga o'xshamaydi - ` +
        "tozalash to'xtatildi. DATABASE_URL to'g'ri bazaga qaraganini tekshiring.",
    );
  }
}

export async function resetDemoDatabase(
  options: { force?: boolean } = {},
): Promise<DemoResetSummary> {
  if (!IS_DEMO) {
    throw new DemoResetRefused(
      "Bazani tozalash faqat demo rejimida ishlaydi (NEXT_PUBLIC_DEMO_MODE=true)",
    );
  }

  if (!options.force) {
    await assertLooksLikeDemoDatabase();
  }

  // Jadval nomlari o'zgarmas - foydalanuvchi kiritgan qiymat yo'q.
  // `_prisma_migrations` ga tegilmaydi: sxema joyida qoladi.
  // RESTART IDENTITY - chek raqamlari yana #1 dan boshlanadi.
  await prisma.$executeRaw`
    TRUNCATE TABLE
      return_items,
      returns,
      sale_items,
      debt_transactions,
      sales,
      stock_movements,
      products,
      customers,
      users,
      store_settings
    RESTART IDENTITY CASCADE
  `;

  await prisma.storeSettings.create({
    data: {
      id: SETTINGS_ID,
      storeName: "Demo Kanstovar",
      address: "Toshkent sh. (demo manzil)",
      phone: "+998 00 000 00 00",
      receiptFooter: "Bu demo chek - haqiqiy xarid emas.",
      currency: "so'm",
    },
  });

  const users = new Map<string, string>();
  for (const demoUser of DEMO_USERS) {
    const created = await prisma.user.create({
      data: {
        name: demoUser.name,
        pinCode: demoUser.pinCode,
        role: demoUser.role,
      },
    });
    users.set(demoUser.role, created.id);
  }

  const productIds = new Map<string, string>();
  for (const [index, item] of DEMO_PRODUCTS.entries()) {
    const barcode = item.barcode12
      ? completeEan13(item.barcode12)
      : generateInternalBarcode(index + 1);

    const product = await prisma.product.create({
      data: {
        name: item.name,
        barcode,
        category: item.category,
        costPrice: item.costPrice,
        sellPrice: item.sellPrice,
        stockQty: item.stockQty,
        minStockAlert: item.minStockAlert,
        unitType: item.unitType ?? UnitType.PIECE,
        packSize: item.packSize ?? 1,
      },
    });

    // Boshlang'ich qoldiq ham ombor harakati sifatida yoziladi -
    // "qoldiq = harakatlar yig'indisi" qoidasi demo'da ham buzilmasin.
    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        type: MovementType.PURCHASE,
        quantity: item.stockQty,
        unitCost: item.costPrice,
        note: "Boshlang'ich qoldiq (demo)",
      },
    });

    productIds.set(item.name, product.id);
  }

  const customerIds: string[] = [];
  for (const customer of DEMO_CUSTOMERS) {
    const created = await prisma.customer.create({ data: customer });
    customerIds.push(created.id);
  }

  // Namuna cheklar - hisobotlar, qarz daftari va cheklar tarixi bo'sh
  // turmasin. Haqiqiy sotuv xizmati orqali yoziladi, shuning uchun qoldiq,
  // ombor harakatlari va qarzlar ham to'g'ri hisoblanadi.
  const id = (name: string) => {
    const value = productIds.get(name);
    if (!value) throw new Error(`Demo tovari topilmadi: ${name}`);
    return value;
  };
  const cashierId = users.get("CASHIER") as string;
  const adminId = users.get("ADMIN") as string;

  const demoSales = [
    {
      userId: cashierId,
      input: {
        items: [
          { productId: id("Ruchka ko'k (Cello Finegrip)"), quantity: 3 },
          { productId: id("Daftar 12 varaq (katak)"), quantity: 5 },
        ],
        paymentType: "CASH",
      },
    },
    {
      userId: cashierId,
      input: {
        items: [
          { productId: id("A4 qog'oz (500 varaq)"), quantity: 1 },
          { productId: id("Skotch shaffof 48 mm"), quantity: 2 },
        ],
        paymentType: "CARD",
      },
    },
    {
      userId: adminId,
      input: {
        items: [
          { productId: id("Flomaster 12 rang"), quantity: 1 },
          { productId: id("Qalam HB (Koh-i-Noor)"), quantity: 4 },
        ],
        discount: "1000.00",
        paymentType: "CASH",
      },
    },
    {
      userId: cashierId,
      input: {
        items: [
          { productId: id("Daftar 48 varaq (chiziqli)"), quantity: 4 },
          { productId: id("Gel ruchka (0.5 mm, ko'k)"), quantity: 2 },
        ],
        paymentType: "DEBT",
        customerId: customerIds[0],
      },
    },
  ];

  for (const sale of demoSales) {
    await createSale(saleCreateSchema.parse(sale.input), {
      userId: sale.userId,
    });
  }

  // Qarzning bir qismi to'langan - qarz tarixida ikkala tur ham ko'rinsin.
  await registerDebtPayment({
    customerId: customerIds[0],
    amount: money("10000.00"),
    note: "Qisman to'lov (demo)",
  });

  return {
    products: DEMO_PRODUCTS.length,
    users: DEMO_USERS.length,
    customers: DEMO_CUSTOMERS.length,
    sales: demoSales.length,
    resetAt: new Date().toISOString(),
  };
}
