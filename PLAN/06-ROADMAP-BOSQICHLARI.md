# 06 — Roadmap: Fazali Yo'l Xaritasi

Vaqt taxminlari — bitta to'liq stack dasturchi (yoki backend+frontend ikkita kishi) uchun taxminiy. Real vaqt jamoa hajmi va tajribasiga bog'liq.

## Bosqich 0 — Barqarorlashtirish (1-2 hafta)

Maqsad: mavjud kodni xavfsiz va to'g'ri holatga keltirish, hech qanday yangi funksiya qo'shmasdan.

- [ ] X1 — MongoDB credential'larini rotate qilish (**bugunoq**)
- [ ] X2 — Socket `DriverProfile` import bugini tuzatish
- [ ] X3 — Offer socket/REST logikasini birlashtirish
- [ ] X4 — Joi validatsiyasini ride/offer controller'lariga qo'shish
- [ ] X5 — `uz-Cyrl.json` tarjimasini yangilash
- [ ] X6 — Hisobni o'chirish backend endpoint'i
- [ ] Asosiy smoke-test: auth→ride→offer→complete oqimini qo'lda to'liq sinovdan o'tkazish

**Chiqish natijasi:** Kod bazasi ishonchli, buglar yo'q, keyingi integratsiyalar uchun mustahkam zamin.

## Bosqich 1 — Haqiqiy MVP Launch (3-5 hafta)

Maqsad: haqiqiy foydalanuvchi bilan haqiqiy tranzaksiya qila oladigan holatga yetkazish.

- [ ] SMS OTP — Eskiz.uz integratsiyasi (`04`ga qarang)
- [ ] Xarita/geocoding — 2GIS/Yandex'ga o'tish
- [ ] To'lov — kamida Faza A (naqd pul tasdiqlash), imkon bo'lsa Faza B (Click/Payme)
- [ ] Push bildirishnoma — FCM asosiy oqim (yangi offer, offer qabul qilindi, chat xabari)
- [ ] Sentry (yoki muqobil) monitoring ulash
- [ ] Auth/ride/offer uchun integratsion testlar (kamida "golden path")
- [ ] Maxfiylik siyosati va foydalanuvchi shartnomasi matnini qo'shish
- [ ] Google Play Console'ga topshirish uchun tayyorgarlik (agar Android orqali chiqarilsa) — ilova skrinshotlari, tavsif, maxfiylik siyosati linki

**Chiqish natijasi:** Cheklangan auditoriya (masalan, bitta shahar yoki yopiq beta guruh) bilan haqiqiy pilot ishga tushirish mumkin.

## Bosqich 2 — O'sish Funksiyalari (keyingi 1-2 oy)

Maqsad: pilotdan keyingi fikr-mulohaza asosida retensiya va o'sishni oshirish.

- [ ] Haydovchi wallet/balans va pul yechish (Faza C)
- [ ] Referral/promo-kod tizimi
- [ ] Matnli sharh (Review) tizimi
- [ ] Qo'llab-quvvatlash chati/yordam markazi
- [ ] Bekor qilish siyosati va refund mantiqi
- [ ] Analitika/event tracking (Mixpanel/Amplitude yoki custom)
- [ ] Haqiqiy SOS tizimi (backend event + admin signal + favqulodda kontakt)
- [ ] CI/CD pipeline o'rnatish
- [ ] Test qamrovini kengaytirish (E2E, ko'proq integratsion testlar)
- [ ] Haydovchi KYC jarayonini kuchaytirish

**Chiqish natijasi:** Platforma o'z-o'zini boshqara oladigan, kengroq bozorga chiqarishga tayyor holatga keladi.

## Bosqich 3 — Kengayish qarorlari (3+ oy, biznes holatiga bog'liq)

Bu bosqich strategik qaror talab qiladi, avtomatik "keyingi qadam" emas:

- [ ] **Native mobile (Expo)** — agar Capacitor+web yetarli bo'lmasa (masalan, performance yoki native funksiyalar — Bluetooth, background location — kerak bo'lsa), Expo ilovasini to'liq qurish. Aks holda bu loyihani "arxivlash" yoki minimal saqlash rejimiga o'tkazish. Batafsil: `07-PLATFORMA-STRATEGIYASI.md`.
- [ ] Ko'p shahar/mintaqaga kengayish (agar bitta shaharda pilot muvaffaqiyatli bo'lsa)
- [ ] iOS uchun to'liq sinov va App Store'ga topshirish
- [ ] Gamifikatsiya, AI-asosida narx tavsiyasi va boshqa "nice-to-have" funksiyalar

## Vizual jadval

```
Bosqich 0  [██░░░░░░░░░░░░░░░░░░]  1-2 hafta   — Tuzatish
Bosqich 1  [░░██████░░░░░░░░░░░░]  3-5 hafta   — MVP Launch
Bosqich 2  [░░░░░░░░████████░░░░]  1-2 oy      — O'sish
Bosqich 3  [░░░░░░░░░░░░░░░░████]  3+ oy       — Kengayish (qarorga bog'liq)
```
