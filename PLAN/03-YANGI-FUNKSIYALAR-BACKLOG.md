# 03 — Yangi Funksiyalar Backlog

Bu — foydalanuvchi so'ragan asosiy qism: **loyihaga yangi qo'shilishi kerak bo'lgan funksiyalar va narsalar**, muhimlik tartibida guruhlangan. Har biri uchun: nima, nega kerak, murakkablik (S=kichik/kunlar, M=o'rta/1-2 hafta, L=katta/3+ hafta), qaysi qismga tegishli.

## Guruh 1 — Launch uchun shart (ko'rib chiqing `02-MVP-DOIRASI.md` C bo'limi bilan birga)

### 1.1 Real SMS OTP integratsiyasi
- **Nima:** `smsService.js`dagi kod-komment holidagi Eskiz.uz integratsiyasini faollashtirish.
- **Nega:** Hozir hech kim haqiqiy telefon raqami bilan ro'yxatdan o'ta olmaydi (yoki OTP konsolda ko'rinadi — xavfsiz emas).
- **Murakkablik:** S (kod deyarli tayyor, faqat hisob va token kerak).
- **Qism:** Backend. Batafsil: `04-TEXNIK-INTEGRATSIYALAR.md`.

### 1.2 To'lov tizimi (bosqichma-bosqich)
- **Nima:** Fazaga bo'lingan yondashuv:
  - **Faza A (tez):** "Naqd pul" rejimi — safar yakunlanganda ilovada "pul qo'lda to'landi" tugmasi, ikki tomon tasdiqlaydi.
  - **Faza B:** Click/Payme integratsiyasi — ilovada kartadan to'lov, komissiya avtomatik yechiladi.
  - **Faza C:** Haydovchi balansi/wallet — to'plangan pulni yechib olish (payout) funksiyasi.
- **Nega:** Pul aylanmasi bo'lmasa, bu "yo'lovchi topish tarmog'i", biznes emas.
- **Murakkablik:** Faza A — S, Faza B — L, Faza C — M.
- **Qism:** Backend (Payment/Transaction modeli yangi qo'shiladi) + Frontend.

### 1.3 Real xarita/geocoding
- **Nima:** Nominatim'ni Yandex Maps yoki 2GIS API bilan almashtirish; server tomonida masofa/ETA hisoblash (`Ride.estimatedDistance`/`estimatedDuration` maydonlari allaqachon bor, lekin ishlatilmayapti).
- **Nega:** Nominatim sekin, rate-limit qiladi, O'zbekiston manzillari uchun aniqlik past.
- **Murakkablik:** M.
- **Qism:** Backend (yangi geocoding service) + Frontend (MapView/LocationPicker komponentlarini yangilash).

### 1.4 Push bildirishnomalar (Firebase FCM)
- **Nima:** `fcmToken` maydoni allaqachon User modelida bor — endi (a) frontend/mobile'da FCM token olish va yuborish, (b) backend'da `notificationService.js`ga FCM yuborish logikasini qo'shish kerak.
- **Nega:** Ilova yopiq bo'lganda foydalanuvchi yangi offer/xabar haqida bilmaydi — bu real vaqt platformasi uchun kritik.
- **Murakkablik:** M.
- **Qism:** Backend + Frontend (Capacitor push-notifications plagini o'rnatish) + Mobile.

## Guruh 2 — Xavfsizlik va ishonch funksiyalari

### 2.1 Haqiqiy SOS/favqulodda tizimi
- **Nima:** Hozirgi "matn ulashish" o'rniga: backend'ga `SosEvent` yozish, real vaqtda admin panelga signal, foydalanuvchining favqulodda kontaktlariga avtomatik SMS/push, (kelajakda) 112/mahalliy xizmatlar bilan integratsiya imkoniyati.
- **Nega:** Xavfsizlik — ayniqsa ayol yo'lovchilar/haydovchilar uchun ishonch omili, marketingda ham kuchli argument.
- **Murakkablik:** M (asosiy versiya), L (to'liq versiya).
- **Qism:** Backend (yangi model+endpoint) + Frontend + Admin panel (yangi bo'lim).

### 2.2 Haydovchi KYC/tekshiruv jarayonini kuchaytirish
- **Nima:** Hozir haydovchi litsenziya/mashina rasmini yuklaydi, admin qo'lda tasdiqlaydi. Yaxshilash: pasport/litsenziya OCR tekshiruvi (masalan Sumsub yoki mahalliy xizmat), mashina texpasport tekshiruvi.
- **Nega:** Firibgarlikni kamaytirish, foydalanuvchi ishonchini oshirish.
- **Murakkablik:** L.
- **Qism:** Backend (yangi tashqi integratsiya) + Admin panel.

### 2.3 Matnli sharh (review) tizimi
- **Nima:** Hozir faqat 1-5 yulduz reyting bor (Ride modelida inline maydon). Alohida `Review` modeli: matn, sana, javob berish imkoniyati (haydovchi/yo'lovchi javob yozishi).
- **Nega:** Ijtimoiy dalil (social proof) — yangi foydalanuvchilar ishonch hosil qilishi uchun muhim.
- **Murakkablik:** M.
- **Qism:** Backend (yangi model) + Frontend (profil sahifasida ko'rsatish).

## Guruh 3 — O'sish va retention funksiyalari

### 3.1 Referral/promo-kod tizimi
- **Nima:** Har bir foydalanuvchi uchun unikal referral kod, do'stini taklif qilsa ikkalasiga ham bonus (masalan bepul safar yoki chegirma).
- **Nega:** Organik o'sish — yangi bozorda eng arzon foydalanuvchi jalb qilish usuli.
- **Murakkablik:** M.
- **Qism:** Backend (yangi model: `Referral`, `PromoCode`) + Frontend.

### 3.2 Qo'llab-quvvatlash chati/yordam markazi
- **Nima:** FAQ sahifasi + foydalanuvchi-admin chat (mavjud Socket.io chat infratuzilmasidan qayta foydalanish mumkin).
- **Nega:** Muammoli holatlarda (to'lov, bekor qilish, nizolar) foydalanuvchi tashlab ketmasligi uchun.
- **Murakkablik:** M.
- **Qism:** Backend (mavjud chat tizimini kengaytirish) + Frontend (yangi sahifa) + Admin panel (support inbox).

### 3.3 Bekor qilish siyosati va qaytarish (refund) mantiqi
- **Nima:** Safar bekor qilinganda qoidalar (masalan, safardan 1 soat oldin bekor qilsa jarima yo'q, keyin bo'lsa jarima) va to'lov qaytarish oqimi (to'lov tizimi qo'shilgach dolzarb bo'ladi).
- **Nega:** Ishonch va adolat — ayniqsa to'lov tizimi kirgandan keyin zarur.
- **Murakkablik:** M.
- **Qism:** Backend.

### 3.4 Analitika/event tracking
- **Nima:** Mixpanel/Amplitude yoki oddiy custom event log (backend'da `AuditLog`ga o'xshash, lekin foydalanuvchi xatti-harakati uchun): ro'yxatdan o'tish, birinchi safar, konversiya voronkasi.
- **Nega:** Qaysi bosqichda foydalanuvchi tashlab ketayotganini bilmasdan o'sishni optimallashtirib bo'lmaydi.
- **Murakkablik:** S-M.
- **Qism:** Backend + Frontend.

## Guruh 4 — Texnik sog'lomlik (ko'rinmas, lekin shart)

### 4.1 CI/CD pipeline
- **Nima:** GitHub Actions (yoki muqobil): har PR'da testlarni ishga tushirish, backend Docker image build qilish, frontend build tekshirish.
- **Nega:** Hozir hech qanday avtomatik tekshiruv yo'q — har bir o'zgarish qo'lda tekshiriladi, bu xato ehtimolini oshiradi.
- **Murakkablik:** S.
- **Qism:** Repo darajasida (backend + frontend uchun alohida).

### 4.2 Avtomatik test to'plami
- **Nima:** Auth, ride/offer lifecycle, to'lov (qo'shilgach) uchun integratsion testlar; frontend uchun kamida kritik oqimlar (login→ride yaratish→offer qabul qilish) uchun E2E (Playwright).
- **Nega:** Hozir 4 ta sinov bor, biznes-logika deyarli sinovdan o'tmagan — har bir o'zgarish regressiya xavfi tug'diradi.
- **Murakkablik:** L (davomiy jarayon).
- **Qism:** Backend + Frontend.

### 4.2b RBAC "Rollar" tizimini haqiqiy qilish
- **Nima:** Hozir admin panelidagi custom rol/ruxsat CRUD kosmetik — hech qaysi marshrut haqiqatda `Role.permissions`ni tekshirmaydi (batafsil: `05-XATOLAR-VA-XAVFSIZLIK.md` X10). Barcha marshrutlarni qattiq kodlangan `requireRole('admin', ...)` dan `checkPermission('resource:action')` middleware'ga o'tkazish, permission string'lar uchun markaziy katalog yaratish kerak.
- **Nega:** Aks holda admin panelidagi "moslashuvchan rol" reklamasi yolg'on va'da bo'lib qoladi — jamoa o'sib, moderator/custom rollar kerak bo'lganda bu tezda muammoga aylanadi.
- **Murakkablik:** M-L (har bir marshrutni ko'rib chiqish va migratsiya qilish kerak).
- **Qism:** Backend (barcha route fayllari).

### 4.3 Ko'p shaharni qo'llab-quvvatlash kengaytirish
- **Nima:** Mavjud `cities.ts` ro'yxatini kengaytirish, viloyat/tuman darajasida filtrlash qo'shish.
- **Nega:** Hozir cheklangan shahar ro'yxati bor — o'sish bilan barcha O'zbekiston shaharlari/tumanlari kerak bo'ladi.
- **Murakkablik:** S.
- **Qism:** Frontend + Backend (agar server-side validatsiya bo'lsa).

### 4.4 Object storage (S3/GCS)ga o'tish
- **Nima:** Hozir yuklangan rasmlar (avatar, litsenziya, mashina) local disk'da (`/uploads`) saqlanadi — bu server qayta ishga tushganda yoki ko'p instance'da ishlaganda muammo.
- **Nega:** Masshtablanish va ma'lumot yo'qolishining oldini olish uchun.
- **Murakkablik:** S-M.
- **Qism:** Backend.

## Guruh 5 — Kelajak (Bosqich 3+, `06-ROADMAP-BOSQICHLARI.md`ga qarang)

- Native mobile (Expo) to'liq qurilishi
- Gamifikatsiya (haydovchi reytingi/liderlar jadvali)
- Ko'p valyuta/xalqaro kengayish (agar rejalashtirilsa)
- AI-asosida narx tavsiyasi (mavjud `utils/distance.ts`dagi oddiy formuladan rivojlantirilgan)

---
Batafsil texnik integratsiya bosqichlari uchun: [04-TEXNIK-INTEGRATSIYALAR.md](./04-TEXNIK-INTEGRATSIYALAR.md)
Ustuvorlik va vaqt jadvali uchun: [06-ROADMAP-BOSQICHLARI.md](./06-ROADMAP-BOSQICHLARI.md)
