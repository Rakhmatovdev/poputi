# 00 — Umumiy Ko'rinish

## Mahsulot nima

**Yo'l-Yo'lakay** — O'zbekiston uchun mo'ljallangan yo'lovchi-haydovchi platformasi (BlaBlaCar + Uber gibrid modeli). Ikki turdagi safar oqimini birlashtiradi:

1. **On-demand ride** — yo'lovchi hoziroq safar so'rovi yaratadi (nuqta A → nuqta B), yaqin-atrofdagi haydovchilar narx taklif qiladi (offer), yo'lovchi birini tanlaydi.
2. **Rejalashtirilgan intercity safar (DriverTrip)** — haydovchi oldindan (masalan, ertaga ertalab Toshkent → Samarqand) safar e'lon qiladi, mos keluvchi yo'lovchi so'rovlari avtomatik topiladi.

Bu ikki qatlamli model — bitta on-demand taxi ilovasidan farqli o'laroq — O'zbekistondagi shaharlararo yo'lovchi tashish bozorining real ehtiyojiga (odamlar ko'pincha oldindan reja qiladi, lekin ba'zan darrov ham kerak bo'ladi) mos keladi.

## Maqsad auditoriya

- **Yo'lovchilar:** shaharlararo (masalan Toshkent–Samarqand, Toshkent–Farg'ona) arzon va qulay transport qidiruvchilar.
- **Haydovchilar:** shaxsiy mashinasi bor, doimiy yoki vaqti-vaqti bilan yo'lovchi olib, yo'l xarajatlarini qoplashni yoki qo'shimcha daromad topishni xohlovchilar.
- **Admin/moderator:** platformani nazorat qiluvchi jamoa (haydovchilarni tasdiqlash, foydalanuvchilarni boshqarish, statistikani kuzatish).

## Raqobat konteksti

O'zbekiston bozorida bu turdagi xizmatlar asosan norasmiy (Telegram guruhlari, avtostansiyadagi "taksist"lar) yoki qisman raqamlashtirilgan. Yo'l-Yo'lakay'ning afzalligi:
- Rasman ro'yxatdan o'tgan, reytingli haydovchilar
- Narx muzokarasi shaffof (offer tizimi orqali)
- Real-time kuzatuv va chat
- 4 tilda ishlaydi (o'zbek lotin, o'zbek kirill, rus, ingliz) — mintaqadagi til xilma-xilligini hisobga oladi

## MVP nima degani bu loyiha uchun

Odatiy MVP ta'rifidan farqli o'laroq, bu loyihada **kod darajasida "minimal mahsulot" allaqachon yozilgan** — muammo funksionallik yetishmasligida emas, balki **ba'zi kritik oqimlarning haqiqiy tashqi xizmatlarga ulanmaganligida** (mock SMS, xaritasiz geocoding, to'lovsiz tranzaksiya). Shu sababli bu loyiha uchun MVP quyidagicha ta'riflanadi:

> **"MVP tayyor" — degani, haqiqiy foydalanuvchi haqiqiy telefon raqami bilan ro'yxatdan o'tib (real SMS), xaritada aniq manzil tanlab, safar so'rab, haydovchi topib, pulini to'lab (yoki kelishilgan holda naqd), safarni yakunlab, reyting qoldira oladigan holat.**

Bu ta'rif `02-MVP-DOIRASI.md`da checklist shakliga o'tkaziladi.

## Platformalar

- **Web + Android (Capacitor)** — `yol-yolakay-frontend` — hozirgi asosiy va eng tayyor kanal.
- **iOS** — Capacitor orqali texnik jihatdan mumkin, lekin hali sinovdan o'tkazilmagan (App Store talablari, push sertifikatlari kerak).
- **Native mobile (Expo)** — `yol-yolakay-mobile` — kelajak rejasi, hozircha skelet (qarang `07-PLATFORMA-STRATEGIYASI.md`).
