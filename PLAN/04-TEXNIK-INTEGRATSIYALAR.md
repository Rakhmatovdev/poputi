# 04 — Texnik Integratsiyalar

Har bir tashqi xizmat uchun tavsiya, sabab va integratsiya bosqichlari.

## 1. SMS/OTP — Eskiz.uz

**Nega tanlandi:** Kod bazasida (`smsService.js`) allaqachon Eskiz.uz'ga mo'ljallangan struktura bor (kod-komment holida), O'zbekistonda eng keng tarqalgan va arzon SMS shlyuzlaridan biri, mahalliy raqamlar bilan yaxshi ishlaydi.

**Muqobil:** Play Mobile, Semysms — agar Eskiz narxi/sifat mos kelmasa.

**Bosqichlar:**
1. eskiz.uz'da biznes hisob ochish, SMS shabloni (OTP matni) tasdiqlatish
2. `.env`ga `ESKIZ_EMAIL`, `ESKIZ_PASSWORD` (yoki token) qo'shish
3. `smsService.js`dagi mavjud (comment holidagi) integratsiya kodini faollashtirish, token yangilash logikasi (Eskiz token muddati tugaydi) qo'shish
4. `OTP_MOCK=false` production'da
5. Fallback: agar SMS yuborish muvaffaqiyatsiz bo'lsa, xato log qilish va foydalanuvchiga aniq xabar (masalan "qayta urinib ko'ring")
6. Narxni monitoring qilish — SMS balans kam qolganda admin panelga ogohlantirish (kelajakda)

## 2. To'lov — Click / Payme

**Nega tanlandi:** Click va Payme — O'zbekistondagi ikkita dominant to'lov tizimi (mahalliy kartalar — Uzcard/Humo — bilan ishlaydi). Ikkalasi ham keng qamrovli SDK/API hujjatlariga ega.

**Tavsiya:** Ikkalasini ham qo'llab-quvvatlash (foydalanuvchiga tanlov berish), lekin **birinchi navbatda faqat bittasi** (masalan Click, hujjatlari soddaroq) bilan boshlash, MVP tezroq chiqishi uchun.

**Bosqichlar:**
1. Click/Payme'da tadbirkor sifatida ro'yxatdan o'tish, merchant ID olish
2. Backend'da yangi `Payment`/`Transaction` modeli: `rideId`, `amount`, `status` (pending/success/failed/refunded), `provider`, `providerTransactionId`
3. Webhook endpoint — to'lov tizimidan kelayotgan tasdiqlash so'rovlarini qabul qilish (imzo tekshirish bilan)
4. Frontend'da to'lov widget/redirect oqimi (Click/Payme odatda checkout URL yoki SDK beradi)
5. Safar holatiga `payment_status` maydoni qo'shish, safar yakunlanishi to'lov holatiga bog'liq qilinishi (yoki bog'lanmasligi — biznes qarori)
6. Komissiya modeli: platforma har bir to'lovdan necha foiz oladi — bu backend logikasida hisoblanadi

**Oraliq yechim (Faza A, tezroq):** Hech qanday to'lov shlyuzisiz — safar "naqd to'landi" deb ikki tomon (yo'lovchi+haydovchi) tasdiqlaydigan oddiy checkbox/tugma. Bu MVP'ni tezroq chiqarish imkonini beradi, lekin real pul aylanmasini kuzatib bo'lmaydi.

## 3. Xarita/Geocoding — Yandex Maps yoki 2GIS

**Nega tanlandi:** Ikkalasi ham MDH mintaqasida (jumladan O'zbekiston) Google Maps'dan ko'ra to'liqroq va aniqroq manzil ma'lumotiga ega, arzonroq narxlash siyosati bor.

**Taqqoslash:**
- **2GIS:** O'zbekiston shaharlarida juda batafsil (do'kon, bino darajasida), lekin API narxlash/limitlarini alohida tekshirish kerak.
- **Yandex Maps:** Yaxshi yo'l/marshrut hisoblash (routing), MDH mintaqasida keng qo'llaniladi.

**Tavsiya:** 2GIS — manzil qidiruv/geocoding uchun, Yandex — marshrut/masofa/ETA hisoblash uchun (ikkalasini birgalikda ishlatish mumkin).

**Bosqichlar:**
1. API kalitlarini olish (ikkala xizmatda ham hisob ochish)
2. Backend'da `geocodingService.js` (yangi) — frontend'dan kelgan manzilni serverda ham tasdiqlash/normallashtirish (hozir client to'liq ishonchli manzil yuboradi, bu xavfsiz emas)
3. `Ride` yaratishda `estimatedDistance`/`estimatedDuration` maydonlarini avtomatik hisoblash (hozir ular bor, lekin ishlatilmaydi)
4. Frontend `MapView`/`LocationPicker` komponentlarini Nominatim'dan yangi providerga o'tkazish
5. Narx tavsiyasi kalkulyatorini (`utils/distance.ts`) real masofa asosida yangilash

## 4. Push bildirishnoma — Firebase Cloud Messaging (FCM)

**Nega tanlandi:** Bepul, Android+iOS+Web uchun bitta API, Capacitor'da rasmiy plagin (`@capacitor/push-notifications`) mavjud, `fcmToken` maydoni User modelida allaqachon bor.

**Bosqichlar:**
1. Firebase loyihasi yaratish, server key/service account olish
2. Backend'ga `firebase-admin` SDK qo'shish, `notificationService.js`ga FCM yuborish funksiyasini qo'shish (mavjud in-app notification yaratilganda parallel FCM ham yuborilsin)
3. Frontend: `@capacitor/push-notifications` npm paketini o'rnatish (hozir faqat config bor, paket yo'q), token olish va `PATCH /users/update-profile`ga saqlash
4. Android uchun `google-services.json`ni loyihaga qo'shish
5. Bildirishnoma bosilganda tegishli ekranga yo'naltirish (deep link)

## 5. Object Storage — S3-mos xizmat (masalan AWS S3, yoki mahalliy muqobil)

**Bosqichlar:**
1. Bucket yaratish, kirish kalitlarini olish
2. Backend'da Multer'ni disk storage'dan `multer-s3` (yoki muqobil)ga o'tkazish
3. Mavjud `/uploads` fayllarini migratsiya qilish (agar production ma'lumot bo'lsa)

## 6. Error tracking / Monitoring — Sentry

**Bosqichlar:**
1. Sentry loyihasi ochish (backend + frontend uchun alohida)
2. Backend: `@sentry/node` o'rnatish, `errorHandler.js` middleware'ga ulash
3. Frontend: `@sentry/react` o'rnatish, `ErrorBoundary` komponentiga ulash

## Umumiy `.env` qo'shimchalari (production uchun)

```
# SMS
ESKIZ_EMAIL=
ESKIZ_PASSWORD=

# To'lov
CLICK_MERCHANT_ID=
CLICK_SERVICE_ID=
CLICK_SECRET_KEY=
PAYME_MERCHANT_ID=
PAYME_SECRET_KEY=

# Xarita
GEOCODING_PROVIDER=2gis
TWOGIS_API_KEY=
YANDEX_MAPS_API_KEY=

# Push
FIREBASE_SERVICE_ACCOUNT_JSON=

# Storage
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_REGION=

# Monitoring
SENTRY_DSN=
```

**Muhim:** Bu qiymatlar hech qachon Git'ga commit qilinmasin — faqat `.env` (gitignore'da) va deployment platformasining maxfiy o'zgaruvchilar bo'limida saqlansin.
