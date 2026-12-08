# Yunu POS — internetsiz Windows kompyuterga o'rnatish

Kassa, ombor, qarz, hisobot va chek internetsiz ishlaydi. Internet faqat
Telegram hisoboti va Neon'dan ma'lumot ko'chirish uchun kerak.

## 1. Internetli kompyuterda tayyorlash

Do'kon kompyuteri bilan bir xil tizim (Windows, 64-bit) bo'lsin.

```powershell
npm ci
```

```powershell
npm run build
```

`npm run build` uchun `DATABASE_URL` yozilgan `.env.local` yoki `.env` kerak
(baza ishlab turishi shart emas).

Fleshkaga quyidagilarni oling:

- loyiha papkasi **to'liq**, `node_modules` va `.next` bilan birga;
- [Node.js LTS](https://nodejs.org) o'rnatuvchisi (`.msi`), shu kompyuterdagi versiya bilan bir xil;
- [PostgreSQL](https://www.postgresql.org/download/windows/) o'rnatuvchisi. Neon'dan
  ma'lumot ko'chirsangiz, versiyasi Neon bazasinikidan past bo'lmasin.

Fleshkaga `.env` faylini (Neon paroli bor) **ko'chirmang**.

## 2. Do'kon kompyuterida

1. Node.js va PostgreSQL'ni o'rnating. PostgreSQL `postgres` foydalanuvchisi uchun
   parol so'raydi — uni yozib qo'ying. Port `5432` qolsin.
2. Loyiha papkasini masalan `C:\YunuPOS` ga ko'chiring. Ichida eski `.env` bo'lsa o'chiring.
3. `.env.local.example` nusxasini `.env.local` deb nomlang va to'ldiring:
   - `DATABASE_URL` va `DIRECT_URL` ichidagi ikkinchi `postgres` so'zi o'rniga o'z parolingiz.
     Parolda `@ : / # ?` belgilari bo'lmagani ma'qul.
   - `SESSION_SECRET` ga quyidagi buyruq chiqargan qatorni yozing:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 3. Baza

Ikki yo'ldan **bittasini** tanlang.

### A) Onlayn (Neon) bazadagi ma'lumotni ko'chirish

Bir marta internet kerak. Ko'chirish paytida onlayn kassada savdo qilmang.

```powershell
.\scripts\migrate-from-neon.bat
```

Skript Neon `DATABASE_URL` ni so'raydi (Neon sahifasi → Connect). Tartibi:

1. Neon'dan nusxa oladi (`backups\neon_<vaqt>.dump`). Neon o'zgarmaydi.
2. Uni yangi vaqtinchalik bazaga tiklaydi.
3. Har bir jadvaldagi qatorlar sonini solishtiradi.
4. Mos kelsa, `kanstovar_pos` o'rniga qo'yadi. Eski lokal baza o'chirilmaydi,
   `kanstovar_pos_eski_<vaqt>` deb qayta nomlanadi (ichida ma'lumot bo'lsa, oldin `HA` so'raydi).

Tovarlar, xodimlar (PIN), sozlamalar, cheklar va qarzlar — hammasi ko'chadi.
Keyin dastur yangiroq bo'lsa, tuzilmani yangilang:

```powershell
npx prisma migrate deploy
```

### B) Yangi, bo'sh baza

```powershell
npx prisma migrate deploy
```

```powershell
npx prisma db seed
```

`db seed` namunaviy tovarlar va test xodimlarini qo'shadi (admin `1111`,
kassir `2222`). **PIN-kodlarni darhol almashtiring** va namunaviy tovarlarni o'chiring.

## 4. Ishga tushirish

- `scripts\start-pos.vbs` — qora oynasiz ishga tushiradi. Shu faylga sichqonchaning
  o'ng tugmasi → *Отправить → Рабочий стол (создать ярлык)*.
- `scripts\start-pos.bat` — xuddi shu, oyna bilan (muammoni ko'rish uchun).
- `scripts\stop-pos.bat` — fondagi serverni to'xtatadi.

Server ishlamayotgan bo'lsa ishga tushadi, javob berishini kutadi va Chrome
(yo'q bo'lsa Edge) ilova rejimida ochiladi. Server yozuvlari: `logs\server.log`.

Windows yoqilganda o'zi ochilsin desangiz: `Win+R` → `shell:startup` → shu
papkaga `start-pos.vbs` yorlig'ini qo'ying.

## 5. Zaxira nusxa

```powershell
.\scripts\backup-db.bat
```

Nusxa `backups\kanstovar_pos_<sana>_<vaqt>.dump` ga yoziladi. Har kuni 21:00 da
avtomatik olish (`C:\YunuPOS` o'rniga o'z papkangiz; kompyuter yoniq bo'lsin):

```powershell
schtasks /Create /SC DAILY /ST 21:00 /TN "YunuPOS zaxira" /TR 'cmd /c set POS_NO_PAUSE=1&& C:\YunuPOS\scripts\backup-db.bat'
```

Eski nusxalar o'zi o'chmaydi. Vaqti-vaqti bilan `backups` papkasini fleshkaga ko'chiring —
disk buzilsa, shu kompyuterdagi nusxa ham yo'qoladi.

Tiklash (mavjud bazaga tegmaydi, yangisiga yoziladi; `17` o'rniga o'z versiyangiz):

```powershell
& "C:\Program Files\PostgreSQL\17\bin\createdb.exe" -U postgres -h localhost kanstovar_tiklangan
```

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_restore.exe" -U postgres -h localhost -d kanstovar_tiklangan backups\FAYL_NOMI.dump
```

Keyin `.env.local` dagi baza nomini `kanstovar_tiklangan` ga almashtirib, kassani qayta ishga tushiring.

`pg_dump topilmadi` chiqsa, PostgreSQL nostandart papkada: `PG_BIN` muhit
o'zgaruvchisiga uning `bin` papkasini yozing.

## Bilib qo'ying

- **Telegram hisoboti** internet bo'lmasa yuborilmaydi; savdoga ta'sir qilmaydi.
  Shu kun ichida internet paydo bo'lsa qayta urinadi, yarim tundan keyin o'sha kun o'tib ketadi.
- **Boshqa qurilmadan (telefon, ikkinchi kompyuter) kirish** bu sozlamada yo'q:
  server faqat shu kompyuterga ochiq, kirish cookie'si esa tarmoq orqali HTTPS talab qiladi.
- Ba'zi yangi Windows 11 kompyuterlarda VBScript o'chirilgan bo'lishi mumkin —
  u holda `start-pos.bat` dan foydalaning.
- Dastur yangilansa: kassani to'xtating, zaxira oling, yangi fayllarni
  (`node_modules`, `.next` bilan) ko'chiring, `.env.local` va `backups` ni saqlab
  qoling, so'ng `npx prisma migrate deploy`.
