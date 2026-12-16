# 08 — Metrikalar va Risklar

## MVP Launch muvaffaqiyat mezonlari (Bosqich 1 dan keyin)

| Metrika | Nishon (birinchi 4 hafta) | Nega muhim |
|---|---|---|
| OTP yetkazish muvaffaqiyat darajasi | ≥ 95% | Real SMS ishga tushgandan keyin — agar past bo'lsa, provayder/raqam formati muammosi bor |
| Ro'yxatdan o'tish → birinchi ride yaratish konversiyasi | ≥ 30% | Onboarding oqimida to'siq bor-yo'qligini ko'rsatadi |
| Ride yaratish → offer olish o'rtacha vaqt | < 10 daqiqa (shahar ichida) | Haydovchi taqchilligi yoki matching muammosini ko'rsatadi |
| Offer qabul qilish → safar yakunlash darajasi | ≥ 80% | Past bo'lsa — ishonch yoki narx muzokarasi muammosi |
| Ilova qulashi (crash) darajasi | < 1% sessiyalarda | Sentry ulangandan keyin kuzatiladi |
| Haftalik faol foydalanuvchi (WAU) o'sishi | Kuzatib boriladi (nishon yo'q, trend muhim) | O'sish sur'atini tushunish uchun |

## Asosiy risklar va ularni yumshatish

| Risk | Ta'sir | Ehtimollik | Yumshatish |
|---|---|---|---|
| Yagona backend instance (single point of failure) | Yuqori — butun tizim to'xtaydi | O'rta | Docker'dagi mavjud sozlamani production'da load balancer + kamida 2 instance bilan ishga tushirish (Bosqich 1 oxiri) |
| To'lov tizimi yo'qligi (Bosqich 0-1 oralig'ida) | Yuqori — biznes modeli ishlamaydi | Yuqori (hozir mavjud holat) | Faza A (naqd pul tasdiqlash) bilan vaqtinchalik yopish, Faza B tezroq rejalashtirish |
| SMS provayder balansi tugashi | Yuqori — yangi foydalanuvchi ro'yxatdan o'ta olmaydi | O'rta | Balans monitoring + avtomatik ogohlantirish (Bosqich 2) |
| Test qamrovi yo'qligi | O'rta — regressiya buglar sezilmasdan production'ga chiqishi mumkin | Yuqori (hozir mavjud holat) | Bosqich 0-1'da kamida "golden path" testlarini qo'shish |
| MongoDB Atlas credential oshkor bo'lishi | Juda yuqori — ma'lumotlar bazasi buzilishi | Noma'lum (allaqachon xavf ostida) | **Darhol** rotate qilish (`05-XATOLAR-VA-XAVFSIZLIK.md` X1) |
| Haydovchi firibgarligi (soxta profil/hujjat) | O'rta — foydalanuvchi ishonchini yo'qotish | O'rta | KYC jarayonini kuchaytirish (Bosqich 2) |
| Raqobatchi (norasmiy Telegram guruhlar, mavjud taksi ilovalari) | O'rta — bozor ulushini yo'qotish | Yuqori | Tezroq launch, aniq differensiatsiya (rejalashtirilgan intercity + on-demand gibrid) |
| Regulyativ/huquqiy (yo'lovchi tashish litsenziyasi, soliq) | Yuqori — huquqiy muammo | Noma'lum | MVP oldidan yurist bilan maslahatlashish tavsiya etiladi (bu texnik hujjat huquqiy maslahat emas) |

## Kuzatish tavsiyasi

Bosqich 1 tugagandan so'ng, ushbu fayldagi metrikalarni haftalik asosda ko'rib chiqish uchun oddiy dashboard (admin panelning mavjud `AdminDashboard` sahifasini kengaytirish orqali) tashkil etish tavsiya etiladi — bu yangi loyiha emas, mavjud Recharts infratuzilmasidan foydalanish mumkin.
