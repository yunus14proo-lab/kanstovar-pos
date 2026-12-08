/**
 * Seed skripti — test uchun kanstovar tovarlari, mijozlar va sozlamalar.
 *
 * Ishga tushirish:  npm run db:seed    (yoki: npx prisma db seed)
 * Skript idempotent: qayta ishga tushirsa, nusxa yaratmaydi (upsert).
 */
import "./load-env";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import {
  MovementType,
  UnitType,
  UserRole,
} from "../src/generated/prisma/enums";
import { completeEan13, generateInternalBarcode } from "../src/lib/barcode";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL o'rnatilmagan (.env faylini tekshiring)");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

type SeedProduct = {
  name: string;
  category: string;
  costPrice: string;
  sellPrice: string;
  stockQty: number;
  minStockAlert?: number;
  unitType?: UnitType;
  packSize?: number;
  /** Zavod shtrix-kodi (12 raqam, nazorat raqami avtomatik qo'shiladi). */
  factoryBarcode12?: string;
};

/**
 * 20 ta kanstovar tovari. `factoryBarcode12` berilmagan tovarlarga
 * "200" prefiksli ichki EAN-13 generatsiya qilinadi.
 */
const SEED_PRODUCTS: SeedProduct[] = [
  {
    name: "Ruchka ko'k (Cello Finegrip)",
    category: "Yozuv qurollari",
    costPrice: "1200.00",
    sellPrice: "2000.00",
    stockQty: 240,
    minStockAlert: 50,
    factoryBarcode12: "487001000001",
  },
  {
    name: "Ruchka qora (Cello Finegrip)",
    category: "Yozuv qurollari",
    costPrice: "1200.00",
    sellPrice: "2000.00",
    stockQty: 180,
    minStockAlert: 50,
    factoryBarcode12: "487001000002",
  },
  {
    name: "Ruchka qizil (Cello Finegrip)",
    category: "Yozuv qurollari",
    costPrice: "1200.00",
    sellPrice: "2000.00",
    stockQty: 90,
    minStockAlert: 30,
    factoryBarcode12: "487001000003",
  },
  {
    name: "Gel ruchka (0.5 mm, ko'k)",
    category: "Yozuv qurollari",
    costPrice: "2800.00",
    sellPrice: "4500.00",
    stockQty: 120,
    minStockAlert: 30,
    factoryBarcode12: "487001000004",
  },
  {
    name: "Qalam HB (Koh-i-Noor)",
    category: "Yozuv qurollari",
    costPrice: "1500.00",
    sellPrice: "2500.00",
    stockQty: 200,
    minStockAlert: 40,
    factoryBarcode12: "487001000005",
  },
  {
    name: "Qalam to'plami 12 ta (rangli)",
    category: "Rasm chizish",
    costPrice: "14000.00",
    sellPrice: "22000.00",
    stockQty: 35,
    minStockAlert: 10,
    unitType: UnitType.PACK,
    packSize: 12,
    factoryBarcode12: "487002000001",
  },
  {
    name: "O'chirg'ich (oq, kichik)",
    category: "Yozuv qurollari",
    costPrice: "900.00",
    sellPrice: "1500.00",
    stockQty: 150,
    minStockAlert: 40,
  },
  {
    name: "Qalamtarosh (metall)",
    category: "Yozuv qurollari",
    costPrice: "1800.00",
    sellPrice: "3000.00",
    stockQty: 80,
    minStockAlert: 20,
  },
  {
    name: "Daftar 12 varaq (katak)",
    category: "Daftarlar",
    costPrice: "1100.00",
    sellPrice: "1800.00",
    stockQty: 500,
    minStockAlert: 100,
    factoryBarcode12: "487003000001",
  },
  {
    name: "Daftar 48 varaq (chiziqli)",
    category: "Daftarlar",
    costPrice: "4200.00",
    sellPrice: "6500.00",
    stockQty: 220,
    minStockAlert: 50,
    factoryBarcode12: "487003000002",
  },
  {
    name: "Umumiy daftar 96 varaq",
    category: "Daftarlar",
    costPrice: "8500.00",
    sellPrice: "13000.00",
    stockQty: 60,
    minStockAlert: 15,
    factoryBarcode12: "487003000003",
  },
  {
    name: "Bloknot A6 (spiralli)",
    category: "Daftarlar",
    costPrice: "6000.00",
    sellPrice: "9500.00",
    stockQty: 45,
    minStockAlert: 10,
  },
  {
    name: "A4 qog'oz (Svetocopy, 500 varaq)",
    category: "Qog'oz",
    costPrice: "48000.00",
    sellPrice: "65000.00",
    stockQty: 25,
    minStockAlert: 5,
    unitType: UnitType.PACK,
    packSize: 500,
    factoryBarcode12: "487004000001",
  },
  {
    name: "Rangli A4 qog'oz (10 varaq)",
    category: "Qog'oz",
    costPrice: "5500.00",
    sellPrice: "9000.00",
    stockQty: 40,
    minStockAlert: 10,
    unitType: UnitType.PACK,
    packSize: 10,
  },
  {
    name: "Chizg'ich 30 sm (plastik)",
    category: "O'lchov asboblari",
    costPrice: "2200.00",
    sellPrice: "3500.00",
    stockQty: 70,
    minStockAlert: 15,
  },
  {
    name: "Sirkul (matematik to'plam)",
    category: "O'lchov asboblari",
    costPrice: "9000.00",
    sellPrice: "15000.00",
    stockQty: 30,
    minStockAlert: 8,
    factoryBarcode12: "487005000001",
  },
  {
    name: "Yelim-qalam PVA 15 g",
    category: "Yelim va skotch",
    costPrice: "3200.00",
    sellPrice: "5000.00",
    stockQty: 95,
    minStockAlert: 20,
  },
  {
    name: "Skotch shaffof 48 mm",
    category: "Yelim va skotch",
    costPrice: "6500.00",
    sellPrice: "10000.00",
    stockQty: 50,
    minStockAlert: 10,
  },
  {
    name: "Qaychi 16 sm",
    category: "Ofis jihozlari",
    costPrice: "7500.00",
    sellPrice: "12000.00",
    stockQty: 28,
    minStockAlert: 8,
  },
  {
    name: "Stepler №24/6 + skrepkalar",
    category: "Ofis jihozlari",
    costPrice: "16000.00",
    sellPrice: "25000.00",
    stockQty: 18,
    minStockAlert: 5,
    factoryBarcode12: "487006000001",
  },
  {
    name: "Papka-fayl A4 (100 ta)",
    category: "Ofis jihozlari",
    costPrice: "22000.00",
    sellPrice: "33000.00",
    stockQty: 12,
    minStockAlert: 4,
    unitType: UnitType.PACK,
    packSize: 100,
  },
  {
    name: "Marker doska uchun (ko'k)",
    category: "Markerlar",
    costPrice: "5000.00",
    sellPrice: "8000.00",
    stockQty: 44,
    minStockAlert: 12,
  },
  {
    name: "Flomaster 12 rang",
    category: "Rasm chizish",
    costPrice: "13000.00",
    sellPrice: "20000.00",
    stockQty: 22,
    minStockAlert: 6,
    unitType: UnitType.PACK,
    packSize: 12,
  },
  {
    name: "Akvarel bo'yoq 12 rang",
    category: "Rasm chizish",
    costPrice: "11000.00",
    sellPrice: "18000.00",
    stockQty: 16,
    minStockAlert: 5,
    unitType: UnitType.PACK,
    packSize: 12,
  },
  {
    name: "Plastilin 10 rang",
    category: "Rasm chizish",
    costPrice: "9500.00",
    sellPrice: "15000.00",
    stockQty: 3,
    minStockAlert: 6,
    unitType: UnitType.PACK,
    packSize: 10,
  },
];

/** Boshlang'ich do'kon sozlamalari. */
const SEED_SETTINGS = {
  storeName: "Kanstovar Do'koni",
  address: "Toshkent sh., Chilonzor t., Bunyodkor shoh ko'chasi 12",
  phone: "+998 71 200 10 20",
  receiptFooter: "Xaridingiz uchun rahmat! Qaytib keling.",
  currency: "so'm",
};

/**
 * Boshlang'ich xodimlar.
 * DIQQAT: bular faqat test uchun ochiq PIN-kodlar. Haqiqiy do'konga
 * o'rnatishdan oldin ularni almashtirish shart.
 */
const SEED_USERS = [
  { name: "Administrator", pinCode: "1111", role: UserRole.ADMIN },
  { name: "Kassir", pinCode: "2222", role: UserRole.CASHIER },
];

const SEED_CUSTOMERS = [
  {
    phone: "+998901112233",
    fullName: "Akmal Karimov",
    notes: "Yaqin atrofdagi maktab o'qituvchisi, oyma-oy hisob-kitob qiladi",
  },
  {
    phone: "+998933334455",
    fullName: "Dilnoza Rahimova",
    notes: "Ko'p miqdorda daftar oladi",
  },
  {
    phone: "+998971234567",
    fullName: "Shuhrat Tosheva ofisi",
    notes: "Ofis uchun A4 qog'oz, qarzga olishi mumkin",
  },
];

async function main() {
  console.log("Seed boshlandi...");

  // --- Do'kon sozlamalari --------------------------------------------------
  // `update: {}` - sozlamalar allaqachon bo'lsa, do'kon o'zgartirgan
  // qiymatlar ustidan yozilmaydi (seed idempotent).
  const settings = await prisma.storeSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...SEED_SETTINGS },
    update: {},
  });
  console.log(
    `Sozlamalar: ${settings.storeName}, ${settings.receiptWidth}, ${settings.currency}`,
  );

  // --- Xodimlar ------------------------------------------------------------
  let usersCreated = 0;
  for (const user of SEED_USERS) {
    const existing = await prisma.user.findUnique({
      where: { pinCode: user.pinCode },
      select: { id: true },
    });

    if (!existing) {
      await prisma.user.create({ data: user });
      usersCreated += 1;
    }
  }
  console.log(
    `Xodimlar: ${usersCreated} ta yangi (ADMIN PIN 1111, CASHIER PIN 2222 - test uchun)`,
  );

  // --- Tovarlar ------------------------------------------------------------
  let created = 0;
  let updated = 0;

  for (const [index, item] of SEED_PRODUCTS.entries()) {
    const barcode = item.factoryBarcode12
      ? completeEan13(item.factoryBarcode12)
      : generateInternalBarcode(index + 1);

    const existing = await prisma.product.findUnique({
      where: { barcode },
      select: { id: true },
    });

    const product = await prisma.product.upsert({
      where: { barcode },
      create: {
        name: item.name,
        barcode,
        category: item.category,
        costPrice: item.costPrice,
        sellPrice: item.sellPrice,
        stockQty: item.stockQty,
        minStockAlert: item.minStockAlert ?? 5,
        unitType: item.unitType ?? UnitType.PIECE,
        packSize: item.packSize ?? 1,
      },
      update: {
        name: item.name,
        category: item.category,
        costPrice: item.costPrice,
        sellPrice: item.sellPrice,
        minStockAlert: item.minStockAlert ?? 5,
        unitType: item.unitType ?? UnitType.PIECE,
        packSize: item.packSize ?? 1,
      },
    });

    if (existing) {
      updated += 1;
    } else {
      created += 1;
      // Boshlang'ich qoldiq ham hujjatlashtirilgan bo'lsin:
      // har bir yangi tovar uchun bitta PURCHASE harakati yoziladi.
      if (item.stockQty > 0) {
        await prisma.stockMovement.create({
          data: {
            productId: product.id,
            type: MovementType.PURCHASE,
            quantity: item.stockQty,
            unitCost: item.costPrice,
            note: "Boshlang'ich qoldiq (seed)",
          },
        });
      }
    }
  }

  console.log(`Tovarlar: ${created} ta yangi, ${updated} ta yangilandi`);

  // --- Mijozlar ------------------------------------------------------------
  let customersCreated = 0;
  for (const customer of SEED_CUSTOMERS) {
    const existing = await prisma.customer.findFirst({
      where: { phone: customer.phone },
      select: { id: true },
    });

    if (!existing) {
      await prisma.customer.create({ data: customer });
      customersCreated += 1;
    }
  }
  console.log(`Mijozlar: ${customersCreated} ta yangi`);

  const lowStock = await prisma.product.count({
    where: { stockQty: { lte: 6 } },
  });
  console.log(`Kam qolgan tovarlar (<= 6): ${lowStock} ta`);
  console.log("Seed tugadi.");
}

main()
  .catch((error) => {
    console.error("Seed xatosi:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
