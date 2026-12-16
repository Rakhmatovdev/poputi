# Yo‘l-Yo‘lakay takomillashtirish rejasi

2026-11-27 holati. Birinchi maqsad — web va Capacitor Android’da bitta shaharlararo yo‘nalish bo‘yicha yopiq pilot o‘tkazish. Yo‘lovchi real SMS orqali kiradi, safar so‘raydi, haydovchi taklifini qabul qiladi va safarni yakunlaydi. Haydovchi naqd pulni olganini tasdiqlaydi, navbatchi admin esa yordam so‘rovlarini ko‘ra oladi. Kengayish qarori pilotdagi natijalarga bog‘lanadi.

Pilotda rejalashtirilgan `DriverTrip` va tezkor safar so‘rovi tekshiriladi. Loyiha egasi haydovchilar yetarli bo‘lgan yo‘nalishni tanlaydi, navbatchilik va qatnashchilar ro‘yxatini belgilaydi. Karta to‘lovlari, iOS va Expo pilot natijalari asosida baholanadi.

## Tekshirilgan boshlang‘ich holat

| Yo‘nalish | Joriy dalil | Rejaga ta’siri |
|---|---|---|
| Safar va o‘rinlar | REST va Socket.IO’dagi safar holati amallari umumiy servisdan foydalanadi. Taklif qabul qilish va rejalashtirilgan safar o‘rinlari MongoDB tranzaksiyasida yangilanadi. | Parallel qabul, takroriy so‘rov va bekor qilish ssenariylarini avtomatik reliz tekshiruviga qo‘shish. [Safar servisi](../yol-yolakay-backend/src/services/rideLifecycle.js) |
| Integratsiyalar | Eskiz SMS, 2GIS geocoding, Firebase push, Sentry, SOS, naqd to‘lovni tasdiqlash va hisobni o‘chirish kodi mavjud. | Real sozlamalar, provayder ishlashi va qurilmadagi natija staging’da tasdiqlanadi. [Pilot yo‘riqnomasi](09-PILOT-RELIZI.md) |
| Maxfiylik | `GET /api/rides/active-list` va `ride:new` yangi yoki ochiq safar ma’lumotida yo‘lovchining telefon raqamini haydovchilarga uzatadi. Ochiq safar tafsiloti va qidiruv javoblari ham shu maydonni qaytaradi. | Pilotdan oldin safar ishtirokchilari, haydovchilar ro‘yxati va admin uchun qaytariladigan maydonlarni tekshirish va cheklash. [Safar kontrolleri](../yol-yolakay-backend/src/controllers/ride.controller.js) · [Socket hodisalari](../yol-yolakay-backend/src/sockets/ride.socket.js) |
| Backend testlari | `npm test` bilan 9 ta test o‘tdi. MongoDB replica set talab qiluvchi test o‘tkazilmadi. Mahalliy Docker daemon javob bermadi. | Ajratilgan replica set bilan mavjud testni ishga tushirish birinchi texnik vazifalardan biri. [Integratsion test](../yol-yolakay-backend/tests/pilot.integration.test.js) |
| Web va Android | Joriy frontendda `npm run lint` va `npm run build` o‘tdi. To‘rtta tilda 280 tadan bir xil tarjima kaliti bor. Yangilanayotgan navigatsiya, safar yaratish, takliflar, haydovchi sahifasi va bildirishnomalar joriy ish nusxasida. | Qurilma regressiya matritsasi va Android push tekshiruvi alohida qabul mezoni. [Frontend skriptlari](../yol-yolakay-frontend/package.json) · [Android push komponenti](../yol-yolakay-frontend/src/components/common/AndroidPush.tsx) |
| Reliz infratuzilmasi | Backendda Docker Compose va `/api/health` bor. Ishga tushishda MongoDB topologiyasi va Redis tekshiriladi. Health javobi ish vaqtida ularning holatini tekshirmaydi. Repozitoriyda CI workflow topilmadi. | Pull request tekshiruvlari, tayyorlik tekshiruvi va staging rollback mashqini joriy qilish. [Compose](../yol-yolakay-backend/docker-compose.yml) · [Health endpoint](../yol-yolakay-backend/src/app.js) |

## Bosqichlar va o‘tish shartlari

| Bosqich | Taxminiy ish vaqti | Chiqish mezoni |
|---|---|---|
| 0. Barqarorlashtirish | 3–5 ish kuni | Maxfiylik bo‘yicha P0 vazifalari, backend integratsion test va web regressiya tekshiruvlari yakunlangan. |
| 1. Staging va pilot relizi | 5–10 ish kuni | Real SMS, xarita, Android push, yakunlangan safar, naqd hisob va admin SOS staging’da tekshirilgan. Rollback mashqi o‘tkazilgan. |
| 2. Yopiq pilot | 4 hafta | Haftalik natijalar, muammolar va tanlanma hajmi qayd etilgan. Davom etish, tuzatib davom etish yoki qabulni vaqtincha to‘xtatish qarori chiqarilgan. |
| 3. Pilotdan keyingi ishlar | Pilot natijalariga qarab | Eng katta foydalanuvchi muammosiga bog‘langan bitta keyingi ustuvor yo‘nalish tanlangan. |

Vaqt hisoblari rejalashtirish uchun. Staging muddati SMS shabloni, Firebase va boshqa provayder sozlamalari tayyor bo‘lgach boshlanadi. Jadvaldagi mas’ullar ish taqsimoti uchun taklif qilingan rollardir.

## P0 pilotga chiqish uchun vazifalar

| ID | Vazifa va bog‘liqlik | Mas’ul | Qabul mezoni |
|---|---|---|---|
| P0-01 | Iyul auditida qayd etilgan MongoDB hisobining almashtirilganini tekshirish. Tasdiq bo‘lmasa yangi hisobga o‘tish, staging va pilot ulanishini tekshirish, eski hisobni bekor qilish. | Loyiha egasi va infratuzilma | Yangi hisob zarur bo‘lgan huquqlar bilan ishlaydi, eski hisob bekor qilingani tasdiqlangan. Kalitlar sirlar omborida saqlanadi. [Pilot yo‘riqnomasi](09-PILOT-RELIZI.md) |
| P0-02 | Ochiq safarning REST va Socket.IO javoblari uchun minimal ma’lumot shaklini joriy qilish. Taklif, qidiruv, safar tafsiloti va `DriverTrip` moslik javoblarini, shuningdek bildirishnoma tarkibini tekshirish. | Backend va frontend | Yo‘lovchi raqami ochiq safar ro‘yxati va `ride:new` javobidan chiqarilgan. Telefon, aniq manzil va koordinatalar faqat tasdiqlangan rol va safar holatida beriladi. Biriktirilgan safar ishtirokchilarida aloqa ishlaydi. REST va Socket.IO uchun tegishli ruxsat testlari bor. |
| P0-03 | Ajratilgan MongoDB replica set va Redis bilan takrorlanadigan test muhitini tayyorlash. Pull request’larda backend testlari, frontend lint/build va asosiy web safar ssenariysini ishga tushirish. | Backend va reliz | `MONGO_TEST_URI` bilan `pilot REST flow` ishlaydi va muvaffaqiyatli yakunlanadi. Bitta taklif qabul qilinadi, oxirgi o‘rin ikki marta band qilinmaydi, takroriy cancel/complete/cash so‘rovi ikkinchi marta holatni o‘zgartirmaydi. |
| P0-04 | Joriy yo‘lovchi va haydovchi interfeysini quyidagi regressiya matritsasi bilan tekshirish. Ma’lumot shakliga bog‘liq UI tekshiruvlari P0-02 bilan birga bajariladi. | Frontend va QA | Yo‘lovchi va haydovchi oqimlari web’da ishlaydi. 360–420 px ekranlarda asosiy amallar bosiladi, faol safar holati ko‘rinadi va xato yoki uzilishdan keyin foydalanuvchi davom eta oladi. |
| P0-05 | Staging va pilot sozlamalarini ajratish. Eskiz, 2GIS, Firebase, Sentry, HTTPS, Android origin, taklif ro‘yxati va tasdiqlangan hujjat havolalarini sozlash. P0-01 va provayder hisoblariga bog‘liq. | Infratuzilma va loyiha egasi | Ruxsatli raqamga real SMS yetib keladi, taklif ro‘yxatidan tashqaridagi raqam kira olmaydi va demo rejimi o‘chiq. Hudud manzillari topiladi, nazorat xatosi shaxsiy ma’lumotlarsiz monitoringga keladi. |
| P0-06 | Android paketini yig‘ish, real qurilmada yo‘lovchi va haydovchi oqimlarini, push, GPS va navbatchi adminning SOS oqimini sinash. P0-04 va P0-05 ga bog‘liq. | Android, QA va pilot navbatchisi | Web va Android’da safar boshidan oxirigacha o‘tadi. Ilova ochiq, fon rejimida va yopiq holatlarda push yetib kelishi tekshiriladi. Bildirishnoma bosilganda to‘g‘ri safar yoki chat ochiladi. Chiqilgan hisobga yangi push kelmaydi. SOS admin ro‘yxatiga tushadi, ko‘rilganlik holati va javob vaqti qayd etiladi. |
| P0-07 | Staging’da MongoDB va Redis tayyorligini kuzatish, relizni oldingi versiyaga qaytarish va zaxiradan test muhitiga tiklashni mashq qilish. P0-03 va P0-05 ga bog‘liq. | Infratuzilma va reliz | Tayyorlik tekshiruvi muhim servislar uzilganini ko‘rsatadi. Oldingi relizga qaytgach kirish va faol safarni ochish ishlaydi. Tiklash vaqti va tekshirish qadamlari yozilgan. |

### Web va Android regressiya matritsasi

| Oqim | Tekshiruv |
|---|---|
| Yo‘lovchi | OTP va profil → xaritada nuqta tanlash yoki manzil kiritish → safar so‘rovi → taklifni ko‘rish va qabul qilish → chat yoki GPS → yakunlash → tarixda naqd to‘lov va reyting. Taklifsiz holat, bekor qilingan safar va GPS ruxsati rad etilgan holatni ham sinash. |
| Haydovchi | Tasdiqlangan profil → onlayn holat → safar va taklif → qabul xabari → boshlash/yakunlash → naqd to‘lovni tasdiqlash. Rejalashtirilgan safarda o‘rin band bo‘lishi va bekor qilinganda qaytishini tekshirish. |
| Tarmoq va bildirishnoma | So‘rov paytida aloqa uzilishi, qayta ulanish, takroriy bosish va ilovani qayta ochish. Bildirishnomadan faol, tugagan yoki ruxsatsiz safarga o‘tish. Holat serverdan tiklanadi, xabar bir marta ko‘rsatiladi va foydalanuvchi tegishli ekranga qayta oladi. |
| Admin va hisob | Haydovchini tasdiqlash, SOS’ni ko‘rish va qayd etish. Yo‘lovchi, haydovchi va admin huquqlarini tekshirish. Hisob o‘chirilganda sessiya, Socket.IO va push ro‘yxati yangilanishini tasdiqlash. |
| Qurilma va til | Mobil Chrome, bitta desktop brauzer va kamida bitta jismoniy Android qurilma. 360 va 420 px kenglik, yorug‘/qorong‘i mavzu, desktop klaviaturasi va to‘rtta tilda tanlangan oqimlar. Asosiy tugmalar uchun joy yetarli bo‘ladi va tarjima matni kesilib qolmaydi. |

Pilot APK uchun ketma-ketlik `npm run build` → `npx cap sync android` → `gradlew.bat assembleDebug`. Gradle muhiti va real qurilma sozlamalari pilot yo‘riqnomasida. [Pilot relizi](09-PILOT-RELIZI.md)

## Pilotni boshqarish va o‘lchash

P0 mezonlari bajarilgach loyiha egasi va navbatchi admin birinchi taklif guruhini ochadi. Birinchi haftada navbatchi har kuni SMS, safar va yordam so‘rovlarini tekshiradi. Keyingi haftalarda natijalar yo‘nalish va safar turi bo‘yicha ko‘rib chiqiladi. Har bir pilot hodisasiga reliz versiyasi, vaqt va shaxsiy ma’lumotsiz korrelyatsiya identifikatori bog‘lanadi.

| Ko‘rsatkich | Hisoblash | Taklif qilingan mezon |
|---|---|---|
| OTP yetkazilishi | Eskiz hisobotida yetkazilgan SMS / provayder qabul qilgan pilot SMS. | ≥95%. Jami yuborishlar soni va yetkazilish holati noma’lum xabarlar ham ko‘rsatiladi. |
| Birinchi safar yaratish | Pilotda ro‘yxatdan o‘tgan yangi yo‘lovchilardan yetti kun ichida so‘rov yaratganlar ulushi. | ≥30%. To‘liq yetti kun kuzatilgan guruh o‘lchanadi. |
| Birinchi taklifgacha vaqt | So‘rov yaratilishi va birinchi taklif orasidagi p50/p90. Taklif olmagan so‘rovlar ulushi alohida hisoblanadi. | Birinchi haftadagi natijaga qarab on-demand va rejalashtirilgan safar uchun alohida nishon belgilanadi. |
| Qabuldan yakungacha | Qabul qilingan va yakunlash vaqti yetib kelgan safarlardan tugallanganlari ulushi. | ≥80%. Bekor qilingan safarlar sabab bo‘yicha qayd etiladi. |
| Texnik barqarorlik | Web va Android versiyasi bo‘yicha fatal xatoli sessiyalar ulushi, API 5xx, Socket.IO qayta ulanishlari va push yetkazish holati. | Fatal xatoli sessiyalar <1%. Sabablarni topish uchun backend va frontend relizlari bog‘lanadi. |
| SOS javobi | Ochiq navbatchilik vaqtida yuborishdan admin javobni qayd etishigacha. | Barcha SOS yozuvlari ko‘rib chiqiladi. Javob vaqti maqsadini loyiha egasi navbatchilik jadvali bilan pilotdan oldin belgilaydi. |

`GET /api/admin/stats/pilot` va admin panelida so‘rovlar soni, taklifsiz so‘rovlar, birinchi taklifgacha P50/P90 va qabul qilingan safarlar bo‘yicha yakunlanish soni mavjud. Yakunlash vaqti yetgan safarlar guruhi va xatoli sessiyalar ulushi uchun o‘lchov qo‘shish kerak. Kengayish qarorida kamida 30 ta yakunlash vaqti yetib kelgan, qabul qilingan safar bo‘lishi taklif etiladi. Hajm kam bo‘lsa, pilot muddati uzaytiriladi. [Pilot metrikalari](../yol-yolakay-backend/src/controllers/pilotMetrics.controller.js)

**Qabulni vaqtincha to‘xtatish mezoni.** Safar ma’lumotlari ruxsatsiz ko‘rinsa, o‘rin yoki to‘lov noto‘g‘ri hisoblangani tasdiqlansa, SOS navbatchiga yetib bormasa yoki asosiy oqim uzilsa, yangi foydalanuvchilarni qo‘shish to‘xtatiladi. Navbatchi faol safarlarga yordam beradi. Reliz mas’uli sababni baholaydi va oldingi versiyaga qaytish yoki tuzatish chiqarishni belgilaydi. Qayta ochishdan oldin tegishli oqim staging’da qayta sinaladi.

## P1 pilotda aniqlangan muammolarni bartaraf etish

| Yo‘nalish | Bajariladigan ish va natija |
|---|---|
| Safar yaratish va manzil | Manzil natijasi yo‘q, provayder vaqtincha ishlamayapti yoki GPS berilmagan holatlarda xarita nuqtasi va qo‘lda kiritilgan manzil bilan davom etishni tekshirish. Tanlangan hudud uchun manzil sifati va xarita fonini alohida o‘lchash. [Xarita komponenti](../yol-yolakay-frontend/src/components/map/MapView.tsx) |
| Haydovchi va moslik | Yo‘nalish, jo‘nash vaqti va o‘rin bo‘yicha moslikni haqiqiy pilot ma’lumotlarida tahlil qilish. Taklifsiz so‘rovlar ko‘p bo‘lsa, avval haydovchilar soni va filtrlarni tekshirish. Haydovchi profilini tasdiqlash jarayonida rad etish va qayta topshirish sabablarini tushunarli qilish. |
| Bildirishnoma va chat | Yuborish xatolari sabablarini kuzatish, qayta ulanishda holatni tiklash va bildirishnoma o‘qilganligini qurilmalar bo‘yicha tekshirish. Yetkazish muammolari takrorlansa doimiy qayta yuborish navbatini baholash. |
| Hisob va ma’lumotlar | Hisob o‘chirilganda shaxsiy ma’lumot va audit yozuvlari bo‘yicha saqlash muddatlarini loyiha egasi bilan tasdiqlash. Admin uchun hisobni o‘chirish, bloklash va rol o‘zgarishlarining tekshirish dalillarini bir joyda yuritish. |
| Ishlash tezligi | Staging’da login, yangi safar, takliflar va haydovchi ro‘yxatining sahifa yuklanishi hamda API p95 vaqtini yozib olish. Xarita, rasm, JS bo‘laklari va MongoDB indekslarini o‘lchov natijasi ko‘rsatgan joyda optimallashtirish. |
| Reliz va hujjatlar | Takrorlanadigan build va muhit sozlamalarini README’da yozish. CI artefaktlari, reliz versiyasi, sinov natijasi va rollback yo‘riqnomasini bitta reliz yozuviga bog‘lash. |

## P2 kengayish qarorlari

- **Onlayn to‘lov.** Pilot natijasida aniqlangan talab va operatsion xarajat asosida tanlanadi. Birinchi ish hajmiga tranzaksiya holatlari, takroriy provayder xabarlari, hisob solishtirish, bekor qilish va qaytarim ssenariylari kiradi.
- **Yangi yo‘nalish.** Joriy yo‘nalishda safar yakunlanishi va takliflar yetarliligi barqarorlashgach, keyingi yo‘nalish haydovchi taklifi va navbatchilik imkoniga qarab tanlanadi.
- **iOS va Expo.** Web va Capacitor Android natijalari, foydalanuvchi talabi, fon rejimidagi GPS yoki boshqa qurilma imkoniyatlari o‘lchangach, platforma qarori qayta ko‘riladi. [Platforma strategiyasi](07-PLATFORMA-STRATEGIYASI.md)
- **Bir nechta backend nusxasi.** Yuklama yoki uzluksizlik talabi paydo bo‘lsa, Socket.IO xonalari va foydalanuvchi holati, upload saqlash hamda rolling deploy ikki nusxali staging’da tekshiriladi.

Boshlash tartibi — loyiha egasi P0-01 ni tekshiradi va pilot yo‘nalishini tanlaydi. Backendda P0-02 va P0-03, frontendda P0-04 boshlanadi. Keyin provayder hisoblari va staging orqali P0-05–P0-07 bajariladi. Pilot qatnashchilari so‘nggi qabul natijalaridan keyin qo‘shiladi.

## Bajarilish holati

- **P0-02.** REST, Socket.IO, safar qidiruvi, rejalashtirilgan safar mosligi va haydovchining takliflari uchun ochiq safar ma’lumotlari cheklangan. Telefon va aniq manzilni safar egasi, biriktirilgan haydovchi va vakolatli admin ko‘ra oladi.
- **P0-03.** Mahalliy MongoDB replica set va Redis bilan backend testlari o‘tdi. Backend va web tekshiruvlari GitHub Actions workflow’ida sozlangan. [Workflow](../.github/workflows/pilot-checks.yml)
- **P0-04 va P0-06.** Chromium’da 360 va 420 px ekranlarda mahalliy yo‘lovchi, haydovchi va admin oqimlari o‘tdi. Qayta ulanish, chat, SOS, naqd to‘lov va reyting tekshirildi. Android debug APK yig‘ildi. Jismoniy qurilmada staging push va GPS sinovi kutilmoqda.
- **P0-07.** MongoDB yoki Redis to‘xtatilganda `/api/ready` 503, `/api/health` 200 qaytardi. Servislar qayta ishlagach readiness 200 ga qaytdi. Mahalliy muhitda oldingi versiyaga qaytib kirish va faol safarni ochish, so‘ng joriy versiyani qayta ishga tushirish hamda namunaviy ma’lumotni zaxiradan tiklash tekshirildi. Staging mashqi muhit tayyor bo‘lgach o‘tkaziladi.
- **P0-01 va P0-05.** MongoDB hisobi almashtirilgani, staging manzili, provayder sozlamalari va pilot qatnashchilari tasdig‘i loyiha egasiga bog‘liq. [Pilot yo‘riqnomasi](09-PILOT-RELIZI.md)
