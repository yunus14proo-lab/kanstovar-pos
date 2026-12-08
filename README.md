# Yunu POS

Kanstovar do'koni uchun qurilgan kassa (POS) va ombor boshqaruv tizimi.

Brend — **Yunu POS** (@yunus.tma). Mijoz do'konining nomi esa alohida:
u Sozlamalardagi "Do'kon nomi" maydonidan olinadi va chekda, yuqori panelda
hamda Telegram hisobotida o'sha nom chiqadi.

## Brend belgisi

Logo — tayyor rasm, `public/` da:

| Fayl | O'lcham | Qayerda |
| --- | --- | --- |
| `yunu-pos-logo.png` | 411x211 | Kirish ekrani (so'z belgisi + "@yunus.tma") |

Rasm foni **qora, shaffof emas**. Shuning uchun u har doim yumaloq
burchakli to'q yuza sifatida ko'rsatiladi — och fonli panelda ham
qasddan qo'yilgandek ko'rinadi. Fonni shaffof qilish mumkin emas edi:
oq matn chetlari qora hoshiya qoldirar edi.

Komponentlar `src/components/brand/yunu-logo.tsx` da:

- `YunuLogo` — to'liq logo. Butun belgi Instagram havolasi, chunki
  "@yunus.tma" rasmning o'zida.

Logoni almashtirish: `public/yunu-pos-logo.png` ni yangisiga almashtiring va
komponentdagi `width`/`height` qiymatlarini mos keltiring.

Brend qayerda ko'rinadi:

- **Kirish ekrani** — markazda to'liq logo rasmi (butun belgi Instagram havolasi).
- **Yuqori panel** — logotip yo'q, faqat do'kon nomi (Sozlamalardagi "Do'kon nomi").
- **Kassa, "Sotish" tugmasi ostida** — `YunuBrandBlock`
  (`src/components/brand/yunu-wordmark.tsx`).

### Kassadagi brend bloki (SVG + matn)

Bu blok rasm emas, sahifaning o'z elementi:

- **Fon shaffof** — panel rangini oladi, qora quti yo'q.
- **"Yunu" va "PO"** `currentColor` bilan bo'yaladi, ya'ni `text-foreground`
  dan olinadi. "Den" da to'q, "Noch" da och, "Avto" da joriy mavzuga qarab
  — alohida mantiq kerak emas.
- **"S"** har doim o'z rangida: yuqori-chapdan firuza, pastki-o'ngga qarab
  to'q ko'k. SVG ichida `clipPath` (S shakli) + `mask` (diagonal chiziqlar)
  bilan chiziladi, oraliqlardan fon ko'rinadi. Chiziqlar `\` yo'nalishida,
  asl logotipdagidek.
- Matn kengligi `textLength` bilan qat'iy: shrift yuklanmay qolsa ham harflar
  ustma-ust chiqmaydi.
- SVG id lari `useId()` dan olinadi — bir sahifada bir nechta nusxa bo'lsa ham
  to'qnashmaydi.

Faqat **"@yunus.tma"** havola (yangi oynada), butun blok emas: blok "Sotish"
tugmasining tagida turadi va sensorli ekranda tasodifan tegib ketib Instagram
ochilib qolmasligi kerak. Shu sababli blok tugmadan chegara chizig'i va bo'sh
joy bilan ajratilgan.

---

## Onlayn demo rejimi

Xuddi shu kod onlayn demo sifatida ham ishlaydi. Farq bitta muhit
o'zgaruvchisida: `NEXT_PUBLIC_DEMO_MODE=true` (namuna: `.env.demo.example`).
Mijoz do'konining `.env` ida bu o'zgaruvchi yo'q — u yerda ilova avvalgidek
ishlaydi va `/api/demo/reset` 404 qaytaradi.

### Demo'da nima o'zgaradi

| | Demo | Do'kon |
| --- | --- | --- |
| Yuqorida "DEMO" yozuvi | bor | yo'q |
| Kirish ekranida PIN-kodlar va bir bosishda kirish | bor | yo'q |
| Telegram hisoboti | butunlay o'chiq (token saqlanmaydi, yuborish 403, rejalashtiruvchi ishga tushmaydi) | ishlaydi |
| Tovar, sozlama, sotuv, qarz | hammasi ishlaydi | ishlaydi |
| Baza har kecha asl holiga qaytadi | ha | yo'q |

Telegram demo'da o'chiq, chunki admin PIN-kodi ochiq: begona odam o'z botini
ulab, demo nomidan xabar yuborishi mumkin edi.

### Demo bazasi alohida bo'lishi SHART

Mijoz papkasidagi `.env` loyiha `.env` ining nusxasi — ikkalasi bitta Neon
bazaga ulangan. Demo uchun:

1. **Yangi, bo'sh Neon loyihasi** oching. Mavjud bazadan *branch* olmang:
   branch o'sha paytdagi haqiqiy ma'lumotlarni ko'chirib oladi.
2. Yangi `SESSION_SECRET` va `CRON_SECRET` yarating (kamida 32 belgi).
3. Telegram o'zgaruvchilarini qo'ymang.

Birinchi o'rnatish (demo bazasiga):

```powershell
npx prisma migrate deploy
npm run demo:reset
```

### Har kecha asl holiga qaytarish

`vercel.json` dagi Cron har kuni 19:00 UTC da (Toshkentda 00:00)
`GET /api/demo/reset` ni chaqiradi. Vercel `CRON_SECRET` o'rnatilgan bo'lsa,
so'rovga `Authorization: Bearer <CRON_SECRET>` ni o'zi qo'shadi.

Tozalash hamma jadvallarni bo'shatadi (`TRUNCATE ... RESTART IDENTITY`, chek
raqamlari #1 dan boshlanadi) va demo ma'lumotlarini haqiqiy sotuv xizmati orqali
qaytadan yozadi: 15 tovar (bittasi ataylab kam qoldiqli), 2 xodim, soxta
telefonli 3 mijoz, 4 namuna chek va qisman to'langan qarz.

**Himoya qavatlari** (`src/lib/services/demo-reset.ts`):

1. Faqat `NEXT_PUBLIC_DEMO_MODE=true` bo'lsa ishlaydi.
2. Bazada 7 kundan eski chek bo'lsa to'xtaydi — bu demo bazaga o'xshamaydi
   (masalan, demo bayrog'i adashib haqiqiy `.env` ga qo'yilgan bo'lsa).
   Faqat `npm run demo:reset -- --force` bilan o'tadi.
3. HTTP orqali faqat to'g'ri `CRON_SECRET` bilan (aks holda 401).

Tozalashdan keyin xodimlar qaytadan yaratiladi, shuning uchun ochiq turgan demo
sessiyalari chiqib ketadi — bu kutilgan holat.

## Telefon ekrani (360—430px)

Telefonda (md = 768px dan kichik) kassa ekrani alohida moslashadi.
Kompyuter va planshet ko'rinishi o'zgarmagan — barcha qoidalar faqat kichik
ekranga qo'llanadi.

| Joy | Telefonda |
| --- | --- |
| Yuqori panel | Bir qator: do'kon nomi (ostida kim kirgani), rejim tugmalari, chiqish |
| Menyu | Pastki tab-panel (Kassa, Ombor, Qarz, Hisobot, Sozlama) — rolga qarab |
| Savat | Jadval o'rniga kartochkalar: nom, summa, narx, `−/+`, o'chirish |
| "Sotish" | Pastda doim ko'rinadigan panel: jami summa va tugma; sotib bo'lmasa sababi yoziladi |
| Bosiladigan joylar | Kamida 44px |
| Skaner maydoni | O'zini fokuslamaydi (`pointer: coarse`), aks holda ekran klaviaturasi yopilmas edi |

Bluetooth skaner telefonda ham ishlaydi: kodni fokussiz holatda global
tinglovchi (`useScanner`) ushlab oladi.

Pastki menyu va "Sotish" paneli iPhone'ning "home" chizig'idan yuqorida
turadi (`viewportFit: "cover"` + `env(safe-area-inset-bottom)`). Ularning
balandligi `globals.css` dagi `--mobile-nav-h` va `--mobile-checkout-h`
o'zgaruvchilarida.

Hali moslashtirilmagan: Tovarlar, Qarz daftari va Hisobotlardagi jadvallar
telefonda yon tomonga suriladi.

## Ko'rinish rejimlari (Den / Noch / Avto)

Yuqori panelda uch holatli almashtirgich (`src/components/theme-toggle.tsx`):

| Rejim | Ma'nosi |
| --- | --- |
| **Den** | Doim yorug' |
| **Noch** | Doim to'q |
| **Avto** | Tizim/brauzer mavzusiga ergashadi va o'zgarishini kuzatib boradi |

Tanlov `localStorage` da `yunu-pos-theme` kaliti ostida saqlanadi: sahifa
yangilansa yoki boshqa bo'limga o'tilsa ham qoladi. "Avto" tanlanganda
saqlangan qiymat `"system"` bo'lib qoladi, `<html>` dagi `dark` klassi esa
`prefers-color-scheme` ga qarab o'zi almashadi.

Ishlatilgan kutubxona — `next-themes` (loyihada allaqachon bor edi). U
sahifa chizilishidan oldin ishlaydigan kichik skript qo'shadi, shuning uchun
to'q rejimda yuklanishda oq "chaqnash" bo'lmaydi.

To'q rejim ranglari `globals.css` dagi `.dark` blokida: fon, kartalar,
jadvallar, inputlar, chegaralar va holat ranglari (`success`, `warning`,
`destructive`) uchun alohida qiymatlar bor. shadcn/ui komponentlari shu
tokenlardan foydalanadi, shuning uchun barcha sahifalar birdaniga moslashadi.

Chek shabloni bundan mustasno: u har doim oq fon va qora matnda qoladi
(`receipt-printable.tsx`), chunki termoprinterga chiqadi.

### Mavzu almashtirgichda gidratatsiya

`useTheme()` server tomonda haqiqiy qiymatni bilmaydi. Shuning uchun faol
tugma `useSyncExternalStore` bilan aniqlanadigan "mounted" holatidan keyin
belgilanadi — `useEffect` ichida `setState` chaqirilmaydi va server bilan
brauzer belgilari farq qilmaydi.

---

## 1-bosqich holati

Bu bosqichda **ma'lumotlar bazasi arxitekturasi va backend API asosi** qurildi:

- 8 ta jadval qat'iy tiplar, enumlar va indekslar bilan (`prisma/schema.prisma`)
- Boshlang'ich migratsiya SQL fayli (`prisma/migrations/0_init/migration.sql`)
- Tranzaksiyali sotuv va kirim API'lari
- EAN-13 shtrix-kod generatori ("200" prefiksli ichki kodlar)
- 25 ta kanstovar tovari, 2 xodim va do'kon sozlamalari bilan seed skripti
- Kassa savatchasi uchun Zustand store (2-bosqichda UI shu ustiga qo'yiladi)

## 2A-bosqich holati

Kassa interfeysi va PIN-kodli kirish tayyor:

- PIN-kod bilan kirish, imzolangan httpOnly sessiya cookie'si
- Kassa ekrani: ikki skaner bilan ishlaydigan tinglovchi, savat, to'lov
- Naqd / Karta / Aralash / Qarzga to'lov, mijoz tanlash bilan
- `503 TRANSACTION_RETRY` da avtomatik qayta yuborish
- Sotuvdan keyin chek ko'rinishi

## 2B-bosqich holati

- Bo'limlar menyusi va rol cheklovlari (ADMIN / CASHIER)
- Tovarlar va Ombor: jadval, tahrirlash, kirim (PURCHASE), tuzatish
  (ADJUSTMENT/RETURN), harakatlar tarixi
- Qarz daftari: qarzdorlar ro'yxati, mijoz kartasi, qarz to'lash
- Hisobotlar: sana oralig'i va kassir bo'yicha filtr, tushum/foyda,
  kassa yopish uchun tender taqsimoti, eng ko'p sotilganlar, cheklar tarixi
- Termoprinter chek: 58mm / 80mm shablon, sotuvdan keyin va tarixdan chop etish

## 2C-bosqich holati

Kechki Telegram hisoboti tayyor:

- Sozlamalarda bot token, Chat ID, avto-yuborish yoqish/o'chirish, vaqt
  (22:00 — 23:59) va do'kon vaqt mintaqasi
- "Hozir yuborish" tugmasi — darhol yuboradi va natijani (yoki xato sababini)
  o'sha yerda ko'rsatadi
- Server ishlab turganda belgilangan vaqtda avtomatik yuborish
- Bir kun uchun faqat bir marta — server qayta ishga tushsa ham dublikat yo'q

Keyingi bosqich uchun qolganlari: xodimlar boshqaruvi (PIN almashtirish, yangi
kassir qo'shish), sotuvni bekor qilish.

---

## Kechki Telegram hisoboti

### Sozlash

Sozlamalar sahifasida (faqat ADMIN):

| Sozlama | Izoh |
| --- | --- |
| Bot token | BotFather bergan token. Faqat ADMIN ga ko'rinadi |
| Chat ID | Qabul qiluvchi chat yoki guruh |
| Avtomatik yuborish | Yoqilgan bo'lsa, belgilangan vaqtda o'zi ketadi |
| Yuborish vaqti | 22:00 — 23:59, standart 23:00 |
| Vaqt mintaqasi | "Bugun" qachon tugashini belgilaydi, standart `Asia/Tashkent` |

**Nega 00:00 yo'q.** Yarim tun allaqachon ertangi kun, hisobot esa "bugun"
uchun tuziladi. Shuning uchun eng kech vaqt 23:59.

**Nega vaqt mintaqasi alohida saqlanadi.** Server UTC da ishlashi mumkin
(Neon kabi hostingda ko'pincha shunday), do'kon esa Toshkent vaqtida yashaydi.
Kun chegarasi `StoreSettings.timezone` bo'yicha hisoblanadi
(`src/lib/shop-time.ts`), shuning uchun "bugun" har doim do'kon kuni bo'ladi.

### Hisobot nimalarni o'z ichiga oladi

Umumiy tushum, cheklar soni va o'rtacha chek; taxminiy foyda va berilgan
chegirma; to'lov turlari bo'yicha taqsimot; kassada qaysi shaklda tushgani
(naqd / karta / qarzga); bir nechta kassir ishlagan bo'lsa ularning kesimi;
qarz daftari (bugun yozilgan qarz, bugun to'langan, umumiy qarz); kam qolgan
tovarlar va eng ko'p sotilgan 5 ta tovar.

Xabar Telegram HTML formatida yuboriladi, matn `escapeHtml` bilan
xavfsizlanadi (do'kon nomida `<` bo'lsa ham xabar buzilmaydi).

### Avtomatik yuborish qanday ishlaydi

Next.js da ichki cron yo'q. `src/instrumentation.ts` dagi `register()`
server jarayoni ishga tushganda bir marta chaqiriladi va u daqiqalik
tekshiruvni yoqadi (`src/lib/services/report-scheduler.ts`).

Har tekshiruvda: avto-yuborish yoqilganmi, do'kon vaqtida belgilangan vaqt
kelganmi va bugun yuborilganmi.

**Takrorlanmaslik bazada hal qilinadi.** Yuborishdan oldin kun ATOMAR
ravishda "band qilinadi":

```
UPDATE store_settings SET "lastAutoReportDate" = '2026-12-04'
WHERE id = 'default' AND ("lastAutoReportDate" IS NULL OR "lastAutoReportDate" <> '2026-12-04')
```

Bu so'rov faqat bitta jarayonda 1 qator yangilaydi. Qolganlari 0 oladi va
yuborishdan voz kechadi — shuning uchun server qayta ishga tushsa, ikkita
instansiya ishlasa yoki sahifa yangilansa ham dublikat bo'lmaydi. Yuborish
muvaffaqiyatsiz bo'lsa bandlik qaytariladi, keyingi daqiqada qayta urinadi.

### Cheklov, ochiq aytganda

Avtomatik yuborish **faqat server ishlab turganda** bajariladi. Kechqurun
kompyuter o'chirilsa, o'sha kunning hisoboti avtomatik ketmaydi va yarim
tundan keyin ham o'zi yuborilmaydi (kun almashgan). Ertalab "Hozir yuborish"
tugmasi o'sha kunning hisobotini yuborishga yaramaydi — u har doim joriy
kunni yuboradi.

Kechasi ham ishlashi kerak bo'lsa, ikki yo'l bor: kompyuterni o'chirmaslik,
yoki `POST /api/reports/telegram/send` ni tashqi cron (masalan Windows
Task Scheduler) orqali chaqirish.

### API

```
POST /api/reports/telegram/send    (faqat ADMIN)
```

Kunlik takrorlanmaslik hisoblagichiga tegmaydi — qo'lda yuborish har doim
ishlashi kerak. Javoblar: `200 sent`, `400 TELEGRAM_NOT_CONFIGURED`
(token yoki Chat ID yo'q), `502 TELEGRAM_SEND_FAILED` (sababi bilan:
token noto'g'ri, chat topilmadi, bot bloklangan va h.k.), `403` kassir uchun.

---

## Bo'limlar va rollar

| Bo'lim | ADMIN | CASHIER |
| --- | --- | --- |
| Kassa (POS) | ha | ha |
| Qarz daftari (to'lov qabul qilish ham) | ha | ha |
| Hisobotlar | hamma kassirlar | **faqat o'z smenasi** |
| Tovarlar va Ombor | ha | yo'q |
| Sozlamalar | ha | yo'q |

Cheklov ikki joyda bir vaqtda qo'llanadi:

- **Interfeysda** — menyuda ko'rinmaydi, to'g'ridan-to'g'ri havola bilan
  kirilsa "Bu bo'lim sizga ochiq emas" chiqadi (`AppShell` ning
  `requiredRole` parametri).
- **Serverda** — har bir tegishli endpointda `requireAdmin()`. Interfeys
  cheklovini brauzerda chetlab o'tish mumkin, server cheklovini yo'q:
  interfeys faqat qulaylik uchun.

### Kassir nimani ko'ra olmaydi

`GET /api/sales` va `GET /api/reports/summary` da kassir uchun `userId`
parametri **e'tiborga olinmaydi** va majburan sessiyadagi xodim bilan
almashtiriladi. Begona chek `GET /api/sales/:id` orqali so'ralsa, 403 emas
404 qaytadi — aks holda chek raqami bor-yo'qligini bilib olish mumkin bo'lardi.

---

## Kirish va ruxsatlar

### PIN-kod bilan kirish

```
POST /api/auth/login    { "pinCode": "1111" }  -> 200 + sessiya cookie
POST /api/auth/logout                          -> 200, cookie o'chadi
GET  /api/auth/me                              -> 200 { user } yoki 401
```

Sessiya `kpos_session` nomli **httpOnly** cookie'da saqlanadi: ichida faqat
`userId` va muddat bor, HMAC-SHA256 bilan imzolangan (`SESSION_SECRET`).
PIN-kod cookie'ga ham, javobga ham yozilmaydi. Muddati 12 soat (bir smena).

Har bir so'rovda xodim bazadan qayta o'qiladi — shuning uchun xodim
o'chirilsa yoki `isActive = false` qilinsa, eski cookie darhol ishlamay qoladi.

Kirish urinishlari cheklangan: IP bo'yicha 5 daqiqada 20 marta, keyin
`429 TOO_MANY_ATTEMPTS`. Hisoblagich **xotirada** — server qayta ishga
tushsa nolga qaytadi va bir nechta instansiyada umumiy emas. Bitta do'kon
uchun yetarli, lekin bu cheklovni bilib qo'yish kerak.

### Qaysi endpointlar himoyalangan

`/api/*` ostidagi **barcha** endpointlar sessiya talab qiladi. Istisnolar
faqat ikkitasi:

| Ochiq | Sabab |
| --- | --- |
| `POST /api/auth/login` | kirishning o'zi |
| `GET /` (kassa sahifasi) | statik qobiq, hech qanday ma'lumot yubormaydi |

Qo'shimcha cheklovlar:

| Endpoint | Talab |
| --- | --- |
| `POST /api/sales` | sessiya (kassir shundan olinadi) |
| `GET /api/sales`, `GET /api/reports/summary` | sessiya; kassir faqat o'zini ko'radi |
| `GET /api/products`, `/api/products/barcode/:code` | sessiya (kassaga kerak) |
| `POST /api/products`, `PATCH`/`DELETE /api/products/:id` | **ADMIN** |
| `POST /api/stock/purchase`, `/api/stock/adjust` | **ADMIN** |
| `GET /api/stock/movements` | **ADMIN** |
| `/api/customers`, `POST /api/customers/:id/payments` | sessiya (kassir ham) |
| `PATCH /api/settings` | **ADMIN** |
| `GET /api/settings` | sessiya; `telegramBotToken` faqat **ADMIN** ga |

Sessiyasiz har qanday `/api/*` so'rovi `401 UNAUTHORIZED`, kassir ADMIN
endpointiga urinsa `403 FORBIDDEN` oladi.

### Telegram bot tokeni

`telegramBotToken` — bu do'kon nomidan xabar yuborish huquqi, ya'ni parol
kabi maxfiy. Shuning uchun `GET /api/settings` uni faqat ADMIN ga qaytaradi;
kassir `null` ko'radi va sozlangan-sozlanmaganini `telegramConfigured: true`
dan biladi. `PATCH /api/settings` allaqachon faqat ADMIN uchun, shuning uchun
uning javobida token to'liq qaytadi.

### Rollar bo'yicha keyingi qadam

Hozircha rol faqat sozlamalarni va Telegram tokenini chegaralaydi. Kassirga
ombor kirimi, tovar narxini o'zgartirish yoki sotuvni bekor qilishni taqiqlash
— keyingi bosqich ishi.

> **Kassir izi endi so'rovdan olinmaydi.** `POST /api/sales` tanasidagi
> `userId` e'tiborga olinmaydi; chek har doim sessiyadagi xodimga yoziladi.
> Shu sababli bir kassir boshqasining nomidan chek yoza olmaydi.

---

## Kassa ekrani va skanerlar

### Ikki Bluetooth skaner qanday ishlanadi

Skanerlar klaviatura (HID) sifatida ulanadi: kodni juda tez terib, oxirida
Enter yuboradi. Operatsion tizim ikki klaviaturani **bitta tugma oqimiga**
qo'shib beradi va qaysi belgi qaysi qurilmadan kelganini ajratib bo'lmaydi
(buning uchun WebHID kerak, u esa har bir qurilmaga alohida ruxsat so'raydi
va faqat Chromium'da ishlaydi).

Shuning uchun `src/lib/scanner.ts` ikki darajali himoya qiladi:

1. **Navbat.** Yopilgan har bir kod FIFO navbatga tushadi va ketma-ket qayta
   ishlanadi. Birinchi kod bo'yicha API so'rovi ketayotganda kelgan ikkinchi
   skanerlash yo'qolmaydi — amalda eng ko'p uchraydigan nosozlik aynan shu.
2. **Tiklash.** Ikki kod qo'shilib 26 raqam bo'lib qolsa, uni ikkiga
   ajratishga harakat qiladi: ketma-ket (`AAA...BBB...`) yoki navbatma-navbat
   (`ABABAB...`). Faqat **ikkala yarmi ham EAN-13 nazorat raqamidan o'tsa**
   qabul qilinadi, shuning uchun tasodifan noto'g'ri ajratish ehtimoli juda
   kichik.

**Cheklov, ochiq aytganda:** tiklash 13+13 = 26 raqamli EAN-13 juftligi uchun
ishlaydi. Boshqa uzunlikdagi yoki notekis aralashgan oqimni bitta klaviatura
oqimidan qayta tiklab bo'lmaydi — bunday kod "topilmadi" deb ko'rsatiladi va
qayta skanerlash kerak bo'ladi. Ikki skaner bir xil kassaga ulanadigan bo'lsa,
ularni "suffix: Enter" rejimiga sozlash tavsiya etiladi.

### Ikki yo'l birga ishlaydi

- **Maxsus skaner maydoni** — doimo fokusda turadi, boshqa inputga o'tib
  ketsa o'zi qaytib oladi. Enter bilan ham, Enter yubormaydigan skanerlar
  uchun belgilar to'xtagach o'zi ham yopiladi.
- **Global tinglovchi** — fokus tugmada yoki bo'sh joyda bo'lsa ishlaydi.
  Input ichidagi yozuvga aralashmaydi, shuning uchun qo'lda qidirish erkin.
- **Qo'lda qidirish** maydoni alohida: nom bo'yicha qidiradi, lekin u yerga
  shtrix-kod terilib Enter bosilsa ham skanerlash sifatida qabul qilinadi.

Muvaffaqiyatli qo'shilganda qisqa yuqori ovoz, topilmasa past ovoz, qoldiqdan
oshib ketsa ogohlantirish ovozi chiqadi (Web Audio). Ovoz konteksti brauzer
talabiga ko'ra birinchi PIN bosilishida ochiladi.

### Pul aniqligi interfeysda

Savatdagi barcha hisob-kitob **butun sonda — tiyinda** bajariladi
(`src/lib/money-client.ts`), shuning uchun `0.1 + 0.2` kabi float xatolari
bo'lmaydi va `Decimal(14,2)` aniqligi saqlanadi. Yakuniy summa har holda
serverda, bazadagi narxlar bo'yicha qaytadan hisoblanadi.

### Termoprinter chek

Chek shabloni `src/components/receipt/receipt-printable.tsx` da. U ekranda
ko'rinmaydi (`#print-root`, `hidden`), faqat chop etishda chiqadi:

- `globals.css` dagi `@media print` bloki `body *` ni yashirib, faqat
  `#print-root` ni ko'rsatadi (`display` emas, `visibility` ishlatilgan —
  `display: none` qilingan elementni ba'zi brauzerlar qayta ko'rsata olmaydi);
- shablon ichidagi `<style>` `@page { size: 58mm | 80mm auto; margin: 0 }`
  qo'yadi;
- chek `div` ining o'zi ham mm da qat'iy kenglikka ega, shuning uchun
  printer `@page` ni e'tiborga olmasa ham kenglik to'g'ri chiqadi.

Kenglik `StoreSettings.receiptWidth` dan olinadi, Sozlamalar sahifasida
jonli ko'rinish bilan almashtiriladi. "Chek chiqarish" tugmasi sotuv
tugagandan keyingi oynada ham, Hisobotlardagi cheklar tarixida ham bor.

### `503` da avtomatik qayta yuborish

Sotuv `503 TRANSACTION_RETRY` qaytarsa, UI xatoni darhol ko'rsatmaydi:
300 ms, 800 ms va 1600 ms kutib, jami 4 marta urinadi. Faqat hammasi
muvaffaqiyatsiz bo'lsa xabar beradi. Tugma shu paytda
"Qayta urinilmoqda (2/4)" deb turadi.

**Faqat shu kod uchun qayta yuboriladi.** Tarmoq uzilsa (javob umuman
kelmasa) avtomatik takrorlanMAYDI: javobning yo'qligi sotuv o'tmaganini
bildirmaydi, takrorlash esa ikkinchi chek yozib qo'yishi mumkin. Bunday
holatda kassirga "sotuvlar ro'yxatini tekshiring" deb aytiladi.

Keyingi bosqichda: chekni printerga chiqarish, ombor va hisobot sahifalari.

---

## Ishga tushirish

### 1. PostgreSQL ulanishi

`.env` faylida ulanishni to'ldiring (namuna: `.env.example`):

```env
DATABASE_URL="postgresql://user:parol@host/kanstovar_pos?sslmode=require"
DIRECT_URL="postgresql://user:parol@host-direct/kanstovar_pos?sslmode=require"
```

- `DATABASE_URL` — ilova ishlatadigan ulanish (Neon/Supabase da pooled,
  "-pooler" li URL bo'lishi mumkin).
- `DIRECT_URL` — **faqat migratsiyalar uchun** to'g'ridan-to'g'ri ulanish.
  Pooled URL ustida `prisma migrate` prepared statement xatolari berishi
  mumkin. Ixtiyoriy: bo'sh qoldirilsa, migratsiya ham `DATABASE_URL` dan
  foydalanadi.

**NeonDB:** konsoldagi "Connection string" dan pooled URL ni `DATABASE_URL` ga,
"Direct connection" ni `DIRECT_URL` ga qo'ying. Ikkisida ham
`?sslmode=require` bo'lishi kerak. Neon'da to'g'ridan-to'g'ri host pooled
host'dan `-pooler` qo'shimchasi yo'qligi bilan farq qiladi.

> **`DIRECT_URL` ni to'ldirish tavsiya etiladi, ixtiyoriy emas.** Pooled
> ulanish ustida `prisma migrate` PostgreSQL advisory lock'ini ola olmaydi
> (`P1002: Timed out trying to acquire a postgres advisory lock`), chunki
> pgbouncer bir xil sessiyani kafolatlamaydi. Ba'zan o'tib ketadi, ba'zan
> yo'q — ishonchsiz.

### `P1002` xatosi chiqsa

Agar migratsiya advisory lock kutib uzilsa, pooled ulanishdan qolgan sessiya
lock'ni ushlab turgan bo'ladi. Uni shunday tekshirish mumkin:

```sql
SELECT pid, objid, granted FROM pg_locks WHERE locktype = 'advisory';
```

Yechimlar, xavfsizdan boshlab:

1. `DIRECT_URL` ni to'ldirib, migratsiyani qaytadan urinish.
2. Bir necha daqiqa kutish — Neon ishlamay turgan compute'ni to'xtatadi va
   barcha sessiyalar (demak lock ham) bo'shaydi.
3. Lock'ni butunlay o'chirib qo'yish — **faqat bitta dasturchi ishlayotganda
   va parallel migratsiya bo'lmasa**:

   ```powershell
   $env:PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK="true"; npx prisma migrate deploy
   ```

Lock ikki migratsiya bir vaqtda ishlashidan saqlaydi, shuning uchun 3-variantni
CI'da yoki jamoada ishlatmang.

**Lokal PostgreSQL:**
```env
DATABASE_URL="postgresql://postgres:parol@localhost:5432/kanstovar_pos?schema=public"
```

### 2. Migratsiya va seed

```powershell
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

`npm run db:migrate` — `prisma migrate dev`, mavjud `0_init` migratsiyasini qo'llaydi.
Ishlab chiqarishda: `npm run db:migrate:deploy`.

### npm skriptlari

| Skript | Vazifasi |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `start` | Prod build va ishga tushirish |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Migratsiya yaratish/qo'llash (dev) |
| `npm run db:migrate:deploy` | Migratsiyani prodda qo'llash |
| `npm run db:seed` | Test ma'lumotlarini yuklash |
| `npm run db:reset` | Bazani tozalab, migratsiya + seed |
| `npm run db:studio` | Prisma Studio |
| `npm run db:generate` | Prisma Client generatsiyasi |

---

## Loyiha strukturasi

```
prisma/
  schema.prisma              7 ta model, 5 ta enum, indekslar
  migrations/0_init/         boshlang'ich SQL migratsiya
  seed.ts                    25 ta tovar + 3 mijoz + 2 xodim + sozlamalar
src/
  app/
    page.tsx                 kassa ekrani (server qobig'i)
    layout.tsx
  components/
    app-shell.tsx            navigatsiya, sessiya va rol darvozasi
    pin-login.tsx            PIN-kod bilan kirish
    money-input.tsx          umumiy pul kiritish maydoni
    pos/                     kassa ekrani qismlari
    inventory/               tovarlar, kirim, tuzatish, harakatlar
    debts/                   qarz daftari va mijoz kartasi
    reports/                 hisobotlar
    settings/                do'kon sozlamalari
    receipt/                 termoprinter shabloni va chek oynasi
    ui/                      shadcn/ui komponentlari
  hooks/
    use-scanner.ts           skaner tinglovchisi va navbat
  instrumentation.ts         server ishga tushganda rejalashtiruvchini yoqadi
  store/
    auth-store.ts            faol kassir (Zustand)
    cart-store.ts            savat, tiyinda hisob (Zustand)
    settings-store.ts        do'kon sozlamalari (Zustand)
  app/api/
    auth/                    PIN bilan kirish, chiqish, joriy xodim
    reports/summary          hisobot ko'rsatkichlari
    products/                CRUD + shtrix-kod bo'yicha qidirish
    sales/                   sotuv (tranzaksiya) va tarix
    stock/purchase           omborga kirim (tranzaksiya)
    stock/adjust             korrektirovka / qaytarish
    stock/movements          ombor harakatlari tarixi
    customers/               mijozlar + qarz to'lovlari
    settings/                do'kon sozlamalari
  lib/
    prisma.ts                PrismaClient singleton (pg driver adapter)
    barcode.ts               EAN-13: hisoblash, tekshirish, generatsiya
    receipt-width.ts         "58mm"/"80mm" <-> Prisma enum o'girish
    money.ts                 Decimal pul arifmetikasi, o'rtacha tannarx
    validators.ts            Zod sxemalari
    serializers.ts           Decimal/Date -> JSON DTO
    api.ts                   javob va xato formatlari
    session.ts               imzolangan sessiya cookie'si
    auth-guard.ts            requireUser / requireAdmin
    rate-limit.ts            kirish urinishlari cheklovi
    scanner.ts               skaner buferi va ikki skaner tiklash
    money-client.ts          brauzerda tiyinda hisob
    api-client.ts            fetch + 503 qayta yuborish
    beep.ts                  ovozli signal
    shop-time.ts             do'kon vaqt mintaqasi (sof funksiyalar)
    services/
      reports.ts             hisobot ko'rsatkichlari (API va Telegram uchun umumiy)
      telegram.ts            Telegram Bot API ga yuborish
      daily-report.ts        kunlik hisobot matni va yuborish mantiqi
      report-scheduler.ts    daqiqalik tekshiruv
      sales.ts               createSale, registerDebtPayment
      stock.ts               receivePurchase, adjustStock
      settings.ts            singleton sozlamalar
  generated/prisma/          Prisma Client (git ga tushmaydi)
```

---

## Ma'lumotlar bazasi

| Jadval | Vazifasi |
| --- | --- |
| `products` | Tovarlar: nom, shtrix-kod (unique), tannarx, sotuv narxi, qoldiq |
| `stock_movements` | Har bir qoldiq o'zgarishi: PURCHASE / SALE / RETURN / ADJUSTMENT |
| `sales` | Cheklar: chek raqami (autoincrement), summa, chegirma, foyda, kassir |
| `sale_items` | Chek pozitsiyalari: narx va tannarx sotuv paytidagi holatda muzlatiladi |
| `customers` | Mijozlar va ularning umumiy qarzi |
| `debt_transactions` | Qarz tarixi: DEBT_ADDED / PAYMENT |
| `store_settings` | Singleton (`id = "default"`): do'kon nomi, manzil, telefon, chek matni, valyuta, chek kengligi, Telegram |
| `users` | Xodimlar: ism, 4 xonali PIN (unique), rol `ADMIN`/`CASHIER` |

`sales.userId` — chekni yozgan kassir. Ixtiyoriy (`null` bo'lishi mumkin) va
`onDelete: SetNull`: xodim o'chirilsa, uning cheklari saqlanib qoladi, faqat
kassir havolasi bo'shaydi. Sotuv tarixini yo'qotmaslik uchun shunday.

Muhim qarorlar:

- **Pul** — `Decimal(14, 2)`. Kodda `Prisma.Decimal` bilan ishlanadi, float
  ishlatilmaydi. API javobida string sifatida qaytadi (`"12500.00"`), chunki
  JSON `number` katta summalarda aniqlikni yo'qotadi.
- **Tannarx muzlatiladi** — `sale_items.unitCost` sotuv paytidagi tannarxni
  saqlaydi, shuning uchun keyinroq kirim narxi o'zgarsa ham o'tgan cheklar
  foydasi o'zgarmaydi.
- **Qoldiq faqat harakat orqali** — `PATCH /api/products/:id` `stockQty` ni
  o'zgartirmaydi. Qoldiq faqat sotuv, kirim va korrektirovka orqali o'zgaradi,
  shuning uchun har bir o'zgarishning `StockMovement` izi bor.
- **Tovar o'chirilmaydi** — `DELETE` `isActive = false` qiladi, sotuv tarixi buziladi emas.
- **`MIXED` to'lov** — spetsifikatsiyadagi `paymentType` ro'yxatida `MIXED` bor,
  lekin taqsimot maydonlari yo'q edi. Shuning uchun `sales` jadvaliga
  `paidCash` / `paidCard` / `paidDebt` qo'shildi; bu maydonlar boshqa to'lov
  turlarida ham to'ldiriladi, shunda kassa smenasini yopish oson bo'ladi.
- **`allowNegativeStock`** sozlamasi — qoldiq yetmasa sotuvni bloklash yoki
  ruxsat berish (standart: bloklanadi).
- **`receiptWidth`** — API va interfeysda `"58mm"` / `"80mm"`. Prisma enum
  identifikatori raqam bilan boshlanmasligi uchun kodda u `MM_58` / `MM_80`
  deb nomlanadi, bazada esa `@map` orqali `"58mm"` / `"80mm"` saqlanadi.
  O'girish `src/lib/receipt-width.ts` da, chegarada bajariladi.
- **Ko'p do'konga moslashuv** — do'kon nomi, manzili, telefoni, chek tagidagi
  matn va valyuta kodda qattiq yozilmagan, hammasi `store_settings` da.
  Boshqa do'konga o'rnatishda faqat shu yozuv va xodimlar PIN-kodi o'zgaradi.

### Xodimlar va PIN haqida ogohlantirish

`users.pinCode` hozir **ochiq matnda** saqlanadi va butun jadval bo'ylab
unikal — ya'ni kassada faqat PIN kiritib kirish mumkin. Bu kassa uchun qulay,
lekin baza nusxasi sizib chiqsa, barcha PIN-kodlar ochiq bo'ladi.

Haqiqiy do'konlarga sotishdan oldin PIN ni serverdagi maxfiy kalit bilan
HMAC-hash qilib saqlash tavsiya etiladi: hash deterministik bo'lgani uchun
`@unique` indeks ham, PIN bo'yicha qidirish ham ishlashda davom etadi.
Seed'dagi `1111` / `2222` kodlari faqat ishlab chiqish uchun.

### Ulanish puli va tranzaksiya vaqtlari

Neon kabi uzoq bazada har bir so'rov 200-400 ms oladi, sotuv tranzaksiyasi esa
ulanishni bir necha soniya ushlab turadi. Shuning uchun:

- `src/lib/prisma.ts` da pg puli ochiq ko'rsatilgan: `max` (standart 10,
  `DB_POOL_MAX` bilan o'zgartiriladi), `connectionTimeoutMillis: 10s`.
- Tranzaksiyalarda `maxWait: 10s` va `timeout: 20s`. Prisma ning standart
  `maxWait` qiymati 2 soniya — uzoq baza uchun kam va parallel sotuvlarda
  `P2028` xatosiga olib keladi.
- Do'kon sozlamalari sotuv tranzaksiyasidan **tashqarida** o'qiladi. Ilgari u
  tranzaksiya ichida `upsert` qilinardi va har bir sotuv bitta
  `store_settings` qatorini qulflab, parallel sotuvlarni kutdirardi.

### Ma'lumot butunligi qoidalari

Bazada doimo bajarilishi kerak bo'lgan ikki tenglik:

1. `products.stockQty` = shu tovarning barcha `stock_movements.quantity` yig'indisi
2. `customers.totalDebt` = `DEBT_ADDED` yig'indisi minus `PAYMENT` yig'indisi

Ikkisi ham SQL bilan tekshirilishi mumkin; har qanday farq kodda xatolik
borligini bildiradi.

---

## API

Barcha xatolar bitta formatda qaytadi:

```json
{ "error": { "code": "INSUFFICIENT_STOCK", "message": "Omborda tovar yetarli emas", "details": {} } }
```

| Kod | HTTP | Ma'nosi |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | Yuborilgan ma'lumot sxemaga mos emas |
| `BAD_REQUEST` | 400 | Mantiqiy xato (chegirma summadan katta, MIXED taqsimoti teng emas) |
| `NOT_FOUND` | 404 | Tovar, mijoz yoki sotuv topilmadi |
| `INSUFFICIENT_STOCK` | 409 | Omborda yetarli qoldiq yo'q |
| `UNIQUE_VIOLATION` | 409 | Shtrix-kod yoki PIN band |
| `PAYMENT_EXCEEDS_DEBT` | 409 | To'lov mijoz qarzidan katta |
| `TRANSACTION_RETRY` | 503 | Baza vaqtincha band (P2028/P2034) — amal bajarilmadi, qayta urinish mumkin |
| `UNAUTHORIZED` | 401 | Sessiya yo'q yoki eskirgan |
| `FORBIDDEN` | 403 | Rol yetarli emas (masalan kassir ADMIN amalida) |
| `TOO_MANY_ATTEMPTS` | 429 | Kirishga juda ko'p urinish |
| `DATABASE_UNAVAILABLE` | 503 | Bazaga ulanib bo'lmadi yoki ulanish uzildi |
| `INTERNAL_ERROR` | 500 | Kutilmagan xato |

`TRANSACTION_RETRY` — **yozuv** so'rovini o'zgarishsiz qayta yuborish
xavfsiz bo'lgan yagona kod: tranzaksiya boshlanmagan, shuning uchun ikki marta
sotuv yozilmaydi.

`DATABASE_UNAVAILABLE` — **o'qish** so'rovlarini qayta urinib ko'rsa bo'ladi
(o'qish idempotent), lekin yozuvni EMAS: ulanish `COMMIT` javobini kutayotgan
paytda uzilsa, sotuv o'tgan bo'lishi ham mumkin.

Bu kod ko'pincha Neon kabi "uxlaydigan" baza uyg'onayotganda chiqadi. Prisma 7
driver adapteri `pg` xatosini o'z sinfiga o'ramaydi (oddiy `Error` keladi,
faqat `clientVersion` biriktirilgan), shuning uchun u `src/lib/api.ts` da
xabar bo'yicha aniqlanadi. Shtrix-kod qidiruvi shu kodda avtomatik qayta
urinadi — kunning birinchi skanerlashi bekorga yo'qolmasligi uchun.

### Tovarlar

```
GET    /api/products?q=ruchka&category=Daftarlar&active=true&lowStock=true&page=1&limit=50
POST   /api/products
GET    /api/products/:id
PATCH  /api/products/:id
DELETE /api/products/:id          -> isActive = false
GET    /api/products/barcode/:barcode    (kassadagi skaner uchun)
```

`POST /api/products` da `barcode` yuborilmasa, "200" prefiksli valid EAN-13
avtomatik generatsiya qilinadi. `stockQty > 0` berilsa, tovar va unga mos
`StockMovement` ("PURCHASE", izoh: "Boshlang'ich qoldiq") bitta tranzaksiya
ichida yaratiladi:

```json
{
  "name": "Ruchka ko'k",
  "category": "Yozuv qurollari",
  "costPrice": "1200.00",
  "sellPrice": "2000.00",
  "stockQty": 100,
  "minStockAlert": 20,
  "unitType": "PIECE"
}
```

### Sotuv

```
POST /api/sales
GET  /api/sales?from=2026-12-01&to=2026-12-31&paymentType=CASH&customerId=...&userId=...
GET  /api/sales/:id            (id yoki chek raqami)
```

`POST /api/sales` **bitta tranzaksiya** ichida quyidagilarni bajaradi:

1. Tovarlar o'qiladi, narx/tannarx/foyda hisoblanadi
2. `Product.stockQty` shartli `updateMany` bilan kamaytiriladi (parallel
   sotuvlarda qoldiq minusga ketmaydi)
3. `Sale` + `SaleItem` yaratiladi
4. Har bir tovar uchun `StockMovement` (`SALE`, manfiy miqdor) yoziladi
5. Qarz qismi bo'lsa — `Customer.totalDebt` oshiriladi va `DebtTransaction`
   (`DEBT_ADDED`) yoziladi

Istalgan qadamda xato chiqsa, hammasi rollback bo'ladi.

```json
{
  "items": [
    { "productId": "clx...", "quantity": 3 },
    { "productId": "cly...", "quantity": 1, "unitPrice": "1700.00" }
  ],
  "discount": "500.00",
  "paymentType": "MIXED",
  "customerId": "clz...",
  "paidCash": "5000.00",
  "paidCard": "3000.00",
  "paidDebt": "2500.00"
}
```

Kassir bu yerda **ko'rsatilmaydi** — u sessiyadan olinadi.

`unitPrice` berilmasa bazadagi `sellPrice` olinadi. `MIXED` da
`paidCash + paidCard + paidDebt` aniq `finalAmount` ga teng bo'lishi shart.
`DEBT` yoki qarz qismi bor `MIXED` da `customerId` majburiy.

**Kassir izi.** `userId` yuborilsa, chek o'sha xodim nomiga yoziladi; xodim
topilmasa 404, faol bo'lmasa 400 qaytadi. `GET /api/sales?userId=...` bilan
bitta kassirning smenasini ajratib olish mumkin. Javobda kassir
`{ id, name, role }` ko'rinishida keladi — `pinCode` hech qachon chiqmaydi.

> **2-bosqichda o'zgaradi:** hozir `userId` so'rov tanasidan olinadi, chunki
> autentifikatsiya hali yo'q. Login qo'shilgach, bu maydon so'rovdan
> **olib tashlanishi** va faqat server sessiyasidan kelishi kerak — aks holda
> bir kassir boshqasining nomidan chek yozishi mumkin.

### Ombor

```
POST /api/stock/purchase
POST /api/stock/adjust
GET  /api/stock/movements?productId=...&type=SALE&from=...&to=...
```

`POST /api/stock/purchase` — tranzaksiya ichida qoldiq oshadi, `costPrice`
yangilanadi va `StockMovement` (`PURCHASE`) yoziladi:

```json
{
  "items": [{ "productId": "clx...", "quantity": 100, "unitCost": "1250.00" }],
  "costMode": "AVERAGE",
  "note": "Toshkent bazasidan kirim"
}
```

- `costMode: "AVERAGE"` (standart) — o'rtacha tortilgan tannarx:
  `(eski_qoldiq x eski_tannarx + kirim x kirim_narxi) / umumiy_qoldiq`
- `costMode: "LAST"` — oxirgi kirim narxi

`POST /api/stock/adjust` — qo'lda korrektirovka (`ADJUSTMENT`) yoki qaytarish
(`RETURN`); `quantity` musbat yoki manfiy.

### Mijozlar va qarz

```
GET   /api/customers?q=akmal&withDebt=true
POST  /api/customers
GET   /api/customers/:id        (+ oxirgi qarz tarixi va sotuvlari)
PATCH /api/customers/:id
POST  /api/customers/:id/payments    { "amount": "50000.00", "note": "..." }
```

To'lov tranzaksiya ichida `totalDebt` ni kamaytiradi va `DebtTransaction`
(`PAYMENT`) yozadi. Qarzdan ortiq to'lov `PAYMENT_EXCEEDS_DEBT` xatosi beradi.

### Hisobotlar

```
GET /api/reports/summary?from=<ISO>&to=<ISO>&userId=<kassir>
```

Javobda: umumiy tushum va taxminiy foyda, cheklar soni va o'rtacha chek,
`tender` (naqd / karta / qarzga — kassa yopish uchun), to'lov turlari
bo'yicha taqsimot, eng ko'p sotilgan 10 ta tovar va (ADMIN uchun) kassirlar
kesimi.

Sana oralig'i **brauzerda** hisoblanadi va ISO ko'rinishida yuboriladi —
shunda server vaqt mintaqasi haqida taxmin qilmaydi.

Eng ko'p sotilganlar xom SQL bilan olinadi, chunki foyda ustun ifodasi
(`(unitPrice - unitCost) * quantity`) Prisma `groupBy` da yo'q. Pul
qiymatlari SQL da `::text` bilan olinadi — float orqali aniqlik
yo'qolmasligi uchun.

### Sozlamalar

```
GET   /api/settings
PATCH /api/settings
```

```json
{
  "storeName": "Kanstovar Do'koni",
  "address": "Toshkent sh., Chilonzor t., Bunyodkor shoh ko'chasi 12",
  "phone": "+998 71 200 10 20",
  "receiptFooter": "Xaridingiz uchun rahmat! Qaytib keling.",
  "currency": "so'm",
  "receiptWidth": "80mm",
  "telegramBotToken": null,
  "telegramChatId": null,
  "allowNegativeStock": false
}
```

Har bir maydon ixtiyoriy — faqat yuborilgani o'zgaradi. `address`, `phone`,
`receiptFooter`, `telegramBotToken`, `telegramChatId` ga `null` yuborib
tozalash mumkin.

Xodimlar jadvali (`users`) 1-bosqichda sxema, seed va sotuvga bog'lanish
darajasida tayyor; PIN bilan kirish endpointi va xodimlar CRUD'i 2-bosqichda,
autentifikatsiya bilan birga qo'shiladi.

---

## Shtrix-kod

`src/lib/barcode.ts`:

| Funksiya | Vazifasi |
| --- | --- |
| `calcEan13CheckDigit(first12)` | Nazorat raqamini hisoblaydi |
| `completeEan13(first12)` | 12 raqamdan to'liq EAN-13 yasaydi |
| `isValidEan13(code)` | Uzunlik + nazorat raqamini tekshiradi |
| `generateInternalBarcode(seq?)` | `"200"` + 9 raqam + nazorat raqami |
| `generateUniqueInternalBarcode(exists)` | Bazada band bo'lmagan kod topadi |
| `isInternalBarcode(code)` | Kod ichki (do'kon) kodimi? |
| `normalizeBarcode(raw)` | Bo'shliq va chiziqchalarni olib tashlaydi |

`"200"` — GS1 ning ichki foydalanish diapazoni, global registrda band emas,
shuning uchun zavod kodlari bilan to'qnashmaydi.

---

## Seed ma'lumotlari

`npm run db:seed` quyidagilarni yaratadi (idempotent — qayta ishga tushsa
nusxa yaratmaydi va mavjud qiymatlar ustidan yozmaydi):

| Nima | Miqdor | Izoh |
| --- | --- | --- |
| Tovarlar | 25 | 8 kategoriya, bir qismi zavod shtrix-kodi bilan, qolganiga ichki kod generatsiya qilinadi |
| Xodimlar | 2 | `Administrator` (ADMIN, PIN `1111`), `Kassir` (CASHIER, PIN `2222`) |
| Mijozlar | 3 | Qarz oqimini sinash uchun |
| Sozlamalar | 1 | Do'kon nomi, manzil, telefon, chek matni, valyuta |
| Ombor harakatlari | 25 | Har bir tovarning boshlang'ich qoldig'i `PURCHASE` sifatida hujjatlashtiriladi |

## Internetsiz Windows o'rnatish

Qo'llanma: [OFFLINE_SETUP.md](OFFLINE_SETUP.md). Skriptlar `scripts/` papkasida.

## Vozvrat (qaytarish)

**Hisobotlar → Cheklar tarixi → Vozvrat** (eski chek uchun "Chek raqami" bo'yicha qidiring).
Qisman yoki to'liq qaytarish mumkin. Kassir faqat o'z chekini, administrator istalganini qaytaradi.

- Tovar omborga qaytadi, `stock_movements` ga `RETURN` yoziladi.
- Chek chegirmasi tovarlarga mutanosib taqsimlanadi.
- Pul: avval chekning qarz qismi mijoz qarzidan ayiriladi, keyin naqd, keyin karta.
  Qarz allaqachon to'langan bo'lsa, ortgani naqd qaytariladi.
- Asl chek o'zgarmaydi; hisobot va Telegram hisoboti qaytarishni **qaytarilgan kuni** ayiradi.

Yangilashdan keyin bazaga bir marta `npx prisma migrate deploy` kerak.
