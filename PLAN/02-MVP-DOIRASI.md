# 02 — MVP Doirasi (Scope)

Bu fayl uchta toifaga ajratadi: **(A) Bor va yetarli**, **(B) Bor lekin ishlamaydi/soxta**, **(C) Umuman yo'q, lekin MVP uchun shart**. Faqat B va C ustida ish qilish kerak — A ga tegmaslik kerak (qayta yozmaslik!).

## A. Bor va yetarli (tegmang, faqat sinovdan o'tkazing)

- OTP asosidagi ro'yxatdan o'tish/kirish oqimi (mock rejimda)
- Profil to'ldirish/tahrirlash
- Ride yaratish, qidirish, tarix
- DriverTrip yaratish va moslashtirish
- Offer yuborish/qabul qilish (REST yo'li)
- Chat (safar doirasida)
- Haydovchi GPS joylashuvi va real-time kuzatuv
- Bildirishnoma markazi (in-app)
- Admin panel (foydalanuvchi/haydovchi/safar boshqaruvi, statistika, audit log)
- RBAC (moslashuvchan rol/ruxsat tizimi)
- 4 tilli i18n (UI darajasida)

## B. Bor lekin ishlamaydi yoki soxta — MVP launch oldidan albatta tuzatish kerak

| # | Nima | Joriy holat | Nima qilish kerak |
|---|------|-------------|---------------------|
| B1 | SMS OTP | Faqat konsolga log qiladi (`OTP_MOCK=true`) | Eskiz.uz (yoki muqobil) bilan real integratsiya — `04-TEXNIK-INTEGRATSIYALAR.md` |
| B2 | Xarita/geocoding | Bepul Nominatim (rate-limit, sekin, aniqlik past O'zbekiston uchun) | Yandex Maps yoki 2GIS API'ga o'tish |
| B3 | Push bildirishnoma | `fcmToken` maydoni bor, hech narsa yubormaydi; Capacitor plagin o'rnatilmagan | Firebase FCM integratsiyasi (backend + frontend + Capacitor plagin) |
| B4 | SOS tugma | Faqat matn/link ulashadi | Kamida: backend'ga event yozish + admin panelga signal + (kelajakda) haqiqiy favqulodda xizmat integratsiyasi |
| B5 | Hisobni o'chirish | Frontend chaqiradi, backend qo'llamaydi | Backend endpoint qo'shish (soft-delete + audit) |
| B6 | Offer socket yo'li | Non-atomic, race condition xavfi, DriverTrip seat kamaytirmaydi | REST'dagi atomic logikaga bog'lash yoki socket yo'lini butunlay olib tashlash |
| B7 | Safar yakunlash (socket) | `DriverProfile` importi noto'g'ri — xato beradi | Import'ni tuzatish (`05-XATOLAR-VA-XAVFSIZLIK.md`) |

## C. Umuman yo'q — MVP uchun shart

| # | Nima | Nega shart |
|---|------|-----------|
| C1 | To'lov/hisob-kitob mexanizmi | Hozir narx faqat "kelishilgan raqam" — real pul aylanmaydi. Hech bo'lmaganda: (a) naqd pul + ilovada "to'landi" belgisi, YOKI (b) real to'lov shlyuzi. Ikkalasi ham `03`/`04`da batafsil. |
| C2 | Real SMS provayder shartnomasi | Productionga chiqishdan oldin Eskiz.uz (yoki muqobil)da hisob ochish, balans to'ldirish |
| C3 | Maps API kaliti | Yandex/2GIS/Google — hisob ochish, billing sozlash |
| C4 | Minimal avtomatlashtirilgan test qatlami | Auth, ride/offer lifecycle, to'lov (yaratilgach) uchun kamida integratsion testlar — regressiyasiz relizlarga kerak |
| C5 | Maxfiylik siyosati va foydalanuvchi shartnomasi (matn) | O'zbekiston qonunchiligi (shaxsiy ma'lumotlarni himoya qilish) talabi, App Store/Play Store talabi |
| C6 | Production monitoring/error tracking (masalan Sentry) | Ishlab chiqarishda buglarni ko'rish uchun hozircha faqat local Winston log bor |

## MVP Launch Checklist (qisqacha)

- [ ] B1–B7 barchasi tuzatilgan
- [ ] C1 (hech bo'lmaganda oddiy versiyasi) ishlayapti
- [ ] C2, C3 — tashqi hisoblar ochilgan va production kalitlar `.env`da (Git'ga **kirmagan holda**)
- [ ] C4 — kamida ride/offer/auth uchun integratsion testlar yashil
- [ ] C5 — matn tayyor va ilovada ko'rsatiladi
- [ ] C6 — xatolar kuzatuv tizimi ulangan
- [ ] `.env`dagi ochiq turgan MongoDB credential'lari rotate qilingan (`05`ga qarang — bu **darhol**, MVPdan oldin ham qilinishi shart)
