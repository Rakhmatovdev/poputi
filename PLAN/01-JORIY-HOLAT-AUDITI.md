# 01 — Joriy Holat Auditi

2026-07-29 kunida 3 ta chuqur kod tekshiruvi (backend, frontend, mobile) asosida.

## Umumiy jadval

| Funksiya | Backend | Frontend (web/Capacitor) | Mobile (Expo) | Holat |
|---|---|---|---|---|
| OTP orqali ro'yxatdan o'tish/kirish | ✅ (mock SMS) | ✅ | ✅ (API layer) | Ishlaydi, lekin real SMS yo'q |
| Profilni to'ldirish/tahrirlash | ✅ | ✅ | ✅ (API layer) | To'liq ishlaydi |
| Ride yaratish (on-demand) | ✅ | ✅ (Leaflet xarita) | ✅ (API layer) | To'liq ishlaydi |
| DriverTrip (rejalashtirilgan safar) | ✅ | ✅ | ✅ (API layer) | To'liq ishlaydi |
| Offer (narx taklifi) yuborish/qabul qilish | ✅ (REST atomic) | ✅ | ✅ (API layer) | Ishlaydi, lekin socket yo'lida bug bor |
| Real-time chat | ✅ | ✅ | ❌ | Web'da ishlaydi |
| Real-time joylashuv (GPS tracking) | ✅ | ✅ | ❌ | Web'da ishlaydi |
| Bildirishnomalar (in-app) | ✅ | ✅ | ✅ (API layer) | Ishlaydi |
| Push bildirishnoma (FCM) | ❌ (field bor, ishlamaydi) | ❌ (plugin o'rnatilmagan) | ❌ | Umuman yo'q |
| Reyting (1-5 yulduz) | ✅ | ✅ | — | Ishlaydi, lekin matnli sharh yo'q |
| Admin panel (foydalanuvchi/haydovchi boshqaruvi) | ✅ | ✅ (Recharts bilan) | — | To'liq ishlaydi |
| RBAC (rol/ruxsat tizimi) | ✅ | ✅ | — | To'liq ishlaydi |
| Audit log | ✅ | ✅ | — | Ishlaydi |
| To'lov/hisob-kitob | ❌ | ❌ (faqat client-side split kalkulyatori) | — | Umuman yo'q |
| Xarita/geocoding | ❌ (server) | ⚠️ Nominatim (bepul, sekin, rate-limit bor) | ❌ | Ishlaydi, lekin production uchun zaif |
| SOS/favqulodda tugma | ❌ | ⚠️ faqat matn ulashadi | — | Soxta (real dispatch yo'q) |
| i18n (4 til) | ✅ (SMS matni uchun) | ✅ (to'liq UI) | ❌ (o'rnatilgan, sozlanmagan) | Web'da to'liq |
| Avtomatik testlar | ⚠️ 4 ta sinov, biznes-logika qamrab olinmagan | ❌ yo'q | ❌ yo'q | Deyarli yo'q |
| CI/CD | ❌ | ❌ | ❌ | Yo'q |
| Hisobni o'chirish | ❌ | ⚠️ chaqiradi, lekin backend qo'llamaydi | — | Ishlamaydi |

## Backend (`yol-yolakay-backend`) — texnik stack

Node.js + Express 4, MongoDB (Mongoose 8, Atlas'da joylashgan), Redis (ioredis, dev uchun in-memory fallback bilan), Socket.io 4, JWT (access+refresh), Joi (faqat auth'da), Multer (local disk upload), Winston/Morgan, Helmet/CORS/rate-limit, Docker (multi-stage + healthcheck).

**Modellar:** User, Role, DriverProfile, DriverTrip, Ride, Offer, Message, Notification, AuditLog. **Payment/Transaction/Vehicle modeli yo'q.**

## Frontend (`yol-yolakay-frontend`) — texnik stack

React 19 + TypeScript + Vite 8, React Router v7, Zustand + React Query, Tailwind v4, Leaflet/react-leaflet + Nominatim (bepul geocoding), axios (refresh-token interceptor bilan), Socket.io-client, i18next (4 til), Capacitor (Android to'liq scaffold qilingan, lekin push/splash/status-bar plaginlari o'rnatilmagan).

**15 ta sahifa:** auth (Login/OTP/CompleteProfile), user (Home/Search/OffersList/RideHistory), driver (Home/SendOffer/Trips/History), shared (Profile/Settings/Notifications), admin (Dashboard/Users/Drivers/Rides/Roles/AuditLogs).

## Mobile (`yol-yolakay-mobile`) — texnik stack

Expo SDK 57, React Native 0.86, React 19.2. **Faqat data qatlami mavjud** (api/, store/, types/, theme/) — hech qanday ekran, navigatsiya yoki UI yo'q. `App.tsx` — placeholder "Ilova tayyor" ekrani. Git'da bitta commit, asosiy kod hali commit qilinmagan.

## Xulosa

Bu — "noldan boshlash kerak" loyiha emas. Bu **"90% qurilgan, lekin ishga tushirish uchun kerakli 5 ta tashqi integratsiya yo'q"** loyiha. Shu sababli MVP reja ko'proq **integratsiya + tuzatish + yangi funksiyalar** ustiga qurilgan, "noldan yozish" emas.
