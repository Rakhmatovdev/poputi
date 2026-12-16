# Yopiq pilotni chiqarish

Pilot web va Capacitor Android orqali ishlaydi. Taklif etilgan telefon raqamlari backend orqali tekshiriladi. Pilot hududi va navbatchi adminni loyiha egasi belgilaydi.

## Muhitlar

- Mahalliy ishlab chiqishda Docker Compose MongoDB replica set va Redis’ni ishga tushiradi. Backend Docker tashqarisida ishlasa, `.env.example`dagi `directConnection=true` manzilidan foydalaning.
- Staging va pilot uchun alohida MongoDB replica set, Redis, Firebase va Sentry loyihalarini sozlang. API va Socket.IO uchun HTTPS manzillarini web build’ga bering. `ADDITIONAL_CLIENT_ORIGINS`ga Android wrapper uchun `https://localhost`ni kiriting.
- Iyul auditida qayd etilgan MongoDB hisobini loyiha egasi bilan almashtiring. Yangi credential’ni servislarning maxfiy sozlamasiga joylang, staging va pilot ulanishlarini tekshiring, keyin avvalgisini bekor qiling.
- Ikkala muhitda `NODE_ENV=production`, `OTP_MOCK=false` va `PILOT_MODE=true` ishlating. `PILOT_PHONE_ALLOWLIST`ga faqat taklif etilgan E.164 raqamlarni kiriting. Pilot admin va haydovchilariga tegishli rollarni bering, haydovchi profillarini tasdiqlang va sinovda yaratilgan demo admin hisoblarini tekshiring.
- Eskiz’da SMS shablonini tasdiqlang. 2GIS kaliti va pilot hududining `DGIS_REGION_ID` qiymatini sozlang. Android uchun shu muhitga tegishli `google-services.json`ni `android/app`ga joylang. Backendga `FCM_PROJECT_ID` va Application Default Credentials, frontendga `VITE_ANDROID_PUSH=true` bering.
- Tasdiqlangan maxfiylik siyosati va foydalanish shartlarining HTTPS manzillarini `VITE_PRIVACY_URL` va `VITE_TERMS_URL`ga kiriting. Pilot build’da `VITE_ENABLE_DEMO=false` bo‘lsin.
- Jarayon ishlab turganini `/api/health` orqali, trafik qabul qilishga tayyorligini `/api/ready` orqali tekshiring. MongoDB yoki Redis tayyor bo‘lmaganda `/api/ready` HTTP 503 qaytaradi.

## Mahalliy avtomatik sinovlar

Ajratilgan MongoDB replica set va Redis’ni ishga tushiring. Repodagi Compose xizmatlari standart portlarda ishlayotgan bo‘lsa, PowerShell’da quyidagi qiymatlardan foydalaning.

```powershell
$env:MONGO_TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
$env:REDIS_TEST_URL = 'redis://127.0.0.1:6379/14'
```

Backend papkasida `npm ci` va `npm test`ni bajaring. Frontend papkasida `npm ci`, `npx playwright install chromium` va `npm run test:smoke`ni bajaring. Brauzer sinovi yo‘lovchi, haydovchi va admin uchun alohida sessiyalar ochadi. Mahalliy OTP rejimi va namunaviy geocoding javobi bilan safar yaratish, taklif qabul qilish, chat, SOS va naqd hisob tekshiriladi. Ajratilgan test xizmatlarini sinov tugagach to‘xtating. [GitHub Actions tekshiruvlari](../.github/workflows/pilot-checks.yml)

## Sinov va chiqish mezonlari

1. Mahalliy avtomatik sinovlarni yakunlang. Backend integratsion testi o‘zi yaratgan vaqtinchalik ma’lumotlar bazasini tozalaydi. Staging’dagi tayyorlik tekshiruvidan MongoDB va Redis ikkalasi uchun tasdiq oling.
2. Frontendda `npm run lint`, `npm run build` va `npx cap sync android`ni ketma-ket ishlating. Android SDK va Java yo‘llarini workspace qo‘llanmasiga muvofiq sozlab `android` papkasida `gradlew.bat assembleDebug` bilan staging APK’ni yig‘ing.
3. Staging’da haqiqiy SMS, manzil qidiruvi va xaritada tanlashni sinang. Android qurilmada GPS, bildirishnoma ruxsatini rad etish va berish, ilova yopiq bo‘lganda push bosilgach to‘g‘ri safar yoki chat ochilishi, hamda tizimdan chiqqan qurilmaga yangi push kelmasligini tekshiring.
4. Web va Android’da yo‘lovchi va haydovchi orqali to‘liq safar o‘tkazing. Naqd to‘lov tasdiqlangach yo‘lovchi tarixida holatni tekshiring. SOS yuboring va navbatchi admin orqali so‘rov ko‘rilganini tasdiqlang. Login va profilda hujjat havolalarini oching.
5. Staging’da nazorat xatosi Sentry’ga shaxsiy ma’lumotlarsiz kelishini tekshiring. Avvalgi backend tasviri va web/Android build’ni saqlang. Pilotga chiqishdan oldin staging’da avvalgi build’ni qayta joylab health check va loginni tekshiring, keyin yangi build’ni qayta joylang.
6. Barcha tekshiruvlar, provayder sozlamalari va navbatchi admin tasdiqlangach pilot ishtirokchilarini kiriting.

## Dastlabki to‘rt hafta

- Eskiz hisobotidan yetkazilgan SMS’larning yuborishga qabul qilingan SMS’larga nisbatini tekshiring. Backenddagi qabul yozuvi yetkazilgan SMS hisoblanmaydi.
- Admin panelidagi **Pilot ko‘rsatkichlari** bo‘limi va `GET /api/admin/stats/pilot` oxirgi to‘rt yetti kunlik davrni ko‘rsatadi. So‘rovlar yaratilgan sanasi bo‘yicha guruhlanadi. Taklif olgan so‘rovlarda birinchi taklifgacha vaqtning medianasi (P50) va 90-persentili (P90) hisoblanadi. Taklifsiz so‘rovlar joriy holat bo‘yicha sanaladi. Yakunlangan safarlar qabul qilingan sanasi bo‘yicha guruhlanadi.
- Sentry’da web va Android JavaScript xatolari hamda backend xatolarini muhit va reliz bo‘yicha ko‘rib chiqing. Navbatchi admin pilot davomida paneldagi SOS ro‘yxatini ochiq kuzatadi.
