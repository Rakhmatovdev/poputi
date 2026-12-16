# 05 — Aniqlangan Xatolar va Xavfsizlik Muammolari

Kod auditi jarayonida aniqlangan, tuzatilishi shart bo'lgan muammolar — murakkablik va shoshilinchlik bo'yicha tartiblangan.

> **Holat (2026-07-29):** X2–X6, X10–X16 kodga tuzatish kiritilib bajarildi. Faqat **X1** foydalanuvchi tomonidan tashqi xizmatda (MongoDB Atlas) qo'lda bajarilishi kerak.

## 🔴 Darhol (Bosqich 0, MVP'dan oldin ham)

### X1. `.env` faylida MongoDB Atlas credential'lari ochiq — ⏳ FOYDALANUVCHI HARAKATI KERAK
- **Muammo:** `yol-yolakay-backend/.env` faylida haqiqiy MongoDB Atlas ulanish satri (login+parol bilan) ochiq matn holida saqlanadi.
- **Xavf:** Agar bu fayl qandaydir tarzda (Git, backup, ekran ulashish) chiqib ketsa, butun ma'lumotlar bazasiga to'liq kirish imkoni beriladi.
- **Tuzatish:**
  1. Hozir MongoDB Atlas panelida ushbu foydalanuvchi parolini **darhol almashtirish** (rotate).
  2. `.env` fayli hech qachon Git'ga qo'shilmaganini tekshirish (`git status`, `.gitignore`da borligini tasdiqlash — allaqachon bor ko'rinadi, lekin tasdiqlash kerak).
  3. Kelajakda maxfiy ma'lumotlarni deployment platformasi (Docker secrets, Railway/Render maxfiy o'zgaruvchilari va h.k.) orqali boshqarish.

### X2. Socket yo'lida `DriverProfile` import xatosi — ✅ BAJARILDI
- **Fayl:** `src/sockets/ride.socket.js` (taxminan 1070-qator)
- **Muammo:** `const { DriverProfile } = require('../models/DriverProfile')` — lekin model `module.exports = DriverProfile` (default export) qiladi. Destructuring natijasida `DriverProfile` — `undefined` bo'ladi.
- **Ta'sir:** Haydovchi safarni **socket orqali** (`ride:status:update` event) yakunlaganda `DriverProfile.findOneAndUpdate(...)` xato beradi (`Cannot read property 'findOneAndUpdate' of undefined`). REST yo'li (`PATCH /api/rides/:id/complete`) to'g'ri ishlaydi — muammo faqat socket yo'lida.
- **Tuzatish:** `const DriverProfile = require('../models/DriverProfile');` (destructuring'siz).

### X3. Offer logikasi ikki marta, ikki xil xavfsizlik darajasida yozilgan — ✅ BAJARILDI
- **Fayllar:** `src/controllers/offer.controller.js` (REST) vs `src/sockets/offer.socket.js` (Socket)
- **Muammo:** REST yo'li `findOneAndUpdate` bilan atomic operatsiya qiladi (race condition'dan himoyalangan) va DriverTrip'ning bo'sh o'rinlarini to'g'ri kamaytiradi. Socket yo'li esa non-atomic va DriverTrip seat kamayishini umuman qilmaydi.
- **Xavf:** Agar frontend ba'zan socket yo'lidan foydalansa, ikki yo'lovchi bir vaqtda bitta joyni "band qilishi" yoki DriverTrip'da joylar soni noto'g'ri hisoblanishi mumkin.
- **Tuzatish:** Frontend hech qachon socket orqali offer yubormasligi/qabul qilmasligi tasdiqlangandan so'ng, `src/sockets/offer.socket.js` fayli butunlay olib tashlandi va `sockets/index.js`dan registratsiyasi o'chirildi. Endi offer yaratish/qabul qilish/rad etish faqat yagona, xavfsiz REST yo'li orqali amalga oshadi.

## 🟡 Tez orada (Bosqich 0-1)

### X4. Joi validatsiyasi faqat `auth.controller.js`da ishlatiladi — ✅ BAJARILDI
- **Muammo:** `validate.js` middleware mavjud edi, lekin ride/offer/driver/admin controller'lari qo'lda `if (!x) return error(...)` tekshiruvi qilardi — bu chetlab o'tilishi oson va tafsilotlarni unutish xavfi bor edi.
- **Tuzatish:** Joi schema'lar qo'shildi: `ride.controller.js` (`createRide`), `offer.controller.js` (`createOffer`), `driver.controller.js` (`registerProfile`, `updateProfile`, `updateLocation` koordinata chegarasi), `admin.controller.js` (`createRole`, `updateRole`, `sendBulkNotification`). Har bir endpoint endi aniq 400 xabar bilan noto'g'ri kiritilgan ma'lumotni rad etadi.

### X5. `uz-Cyrl.json` tarjimasi eskirgan — ✅ BAJARILDI
- **Muammo:** `en.json`/`ru.json`/`uz.json` 2026-07-28'da yangilangan, `uz-Cyrl.json` esa 2026-07-07'dan beri o'zgarmagan edi — 20 ta yangi kalit tarjima qilinmagan edi. Tekshiruv shuni ham ko'rsatdi: **`ru.json` ham xuddi shu 20 kalitni yo'qotgan edi** (faqat uz-Cyrl emas).
- **Tuzatish:** Barcha 4 fayl dasturiy taqqoslandi; 20 ta yetishmayotgan kalit ham `ru.json`ga, ham `uz-Cyrl.json`ga tegishli tarjimalar bilan qo'shildi. Endi barcha 4 til aynan 132 kalitga ega (dasturiy tekshiruv bilan tasdiqlangan).

### X6. Hisobni o'chirish funksiyasi ishlamaydi — ✅ BAJARILDI
- **Muammo:** `authApi.deleteAccount()` frontendda mavjud edi, lekin chaqirilganda `"Account deletion is not supported by the backend yet"` xatosi qaytarardi.
- **Tuzatish:** Backend'ga `DELETE /api/users/me` qo'shildi (soft-delete: `isActive=false` + ism/avatar/passport/fcmToken anonimlashtirish + faol safar bo'lsa rad etish + audit log). `authApi.deleteAccount()` haqiqiy chaqiruvga ulandi. ProfilePage'ga tasdiqlash oynasi bilan ishlaydigan "Hisobni o'chirish" tugmasi qo'shildi. Bonus tuzatish: `verifyOTPHandler`ga `isActive=false` bo'lgan hisoblar OTP orqali qayta kira olmasligi tekshiruvi qo'shildi (avval bloklangan/o'chirilgan hisob OTP orqali "kirib", keyin har bir so'rovda 403 olib chalkash holatga tushardi).

## 🆕 Ushbu mustahkamlash bosqichida qo'shimcha topilgan va tuzatilgan muammolar

### X10. RBAC "Rollar" kolleksiyasi haqiqatda ishlamaydi (kosmetik) — ⚠️ HUJJATLASHTIRILDI, TUZATILMADI
- **Muammo:** Admin panelidagi "Rollar" bo'limi (`AdminRoles.tsx`, `Role` modeli, `checkPermission` middleware) mukammal ko'rinadi, lekin haqiqiy marshrutlar (`role.middleware.js`) `requireRole('admin')` va `requirePermissionOrRole(permission, ...fallbackRoles)` orqali ishlaydi — bularning ikkalasi ham foydalanuvchining `User.role` maydonini **literal string** sifatida tekshiradi va deyarli hech qaysi marshrutda haqiqatda `Role` kolleksiyasidagi `permissions` massivini so'ramaydi (`checkPermission` funksiyasi to'g'ridan-to'g'ri hech qaysi marshrutda ishlatilmaydi). Natijada, admin "Rollar" bo'limida yangi custom rol yaratib, unga turli ruxsatlar bersa ham, bu ruxsatlar **hech qanday marshrutni haqiqatda boshqarmaydi**.
- **Xavf darajasi:** Past-o'rta — hozircha faqat chalkashlik va noto'g'ri kutish (admin "ruxsat berdim" deb o'ylaydi, lekin real ta'siri yo'q). To'g'ridan-to'g'ri xavfsizlik teshigi emas, chunki asosiy marshrutlar hali ham qattiq kodlangan rol ro'yxati bilan himoyalangan.
- **Nega hoziroq tuzatilmadi:** Bu kichik patch emas — barcha marshrutlarni `checkPermission`ga o'tkazish va custom rollarni haqiqiy qilish alohida feature-darajasidagi ish (`03-YANGI-FUNKSIYALAR-BACKLOG.md`ga yangi band sifatida qo'shilishi tavsiya etiladi).
- **Qisman mustahkamlash qilindi:** `updateRole` endi asosiy rollarning (`user`/`driver`/`admin`/`moderator`) `permissions` massivini o'zgartirishga ruxsat bermaydi (`400 Permissions of default roles cannot be changed`) — bu hech bo'lmaganda tasodifiy/tashqi buzilishdan himoyalaydi, custom rollarning kosmetik ekanligini o'zgartirmasa ham.

### X11. `driver.controller.js`da real crash bugi — ✅ BAJARILDI
- **Muammo:** `registerProfile`da `carNumber.toUpperCase()` — agar frontend `carNumber`ni yubormasa (masalan, buggy client yoki to'g'ridan-to'g'ri API so'rovi), `TypeError: Cannot read properties of undefined` bilan qulaydi (500 xato, foydalanuvchiga tushunarsiz).
- **Tuzatish:** `registerProfile`/`updateProfile`ga Joi schema qo'shildi (X4 bilan birga) — endi yetishmayotgan/noto'g'ri maydonlar aniq 400 xabar bilan qaytariladi, crash yo'q.

### X12. `admin.controller.js`da role/bulk-notification validatsiyasi yo'q edi — ✅ BAJARILDI
- **Muammo:** `createRole`/`updateRole`/`sendBulkNotification` uchun deyarli hech qanday input validatsiyasi yo'q edi (rol nomi formati, permissions massiv hajmi, bulk notification uchun userIds soni/format cheklovi yo'q edi — nazariy jihatdan juda katta `userIds` massivi yuborilishi DoS xavfi tug'dirishi mumkin edi).
- **Tuzatish:** Joi schema'lar qo'shildi: rol nomi faqat `[a-z0-9_-]`, `permissions` massivi ≤100 element, bulk notification `userIds` ≤1000 ta valid ObjectId, title/body uzunlik chegaralari.

## 🆕 Ikkinchi mustahkamlash bosqichi: frontend↔backend socket kontrakti auditi

Barcha `socket.emit`/`socket.on` chaqiruvlari frontend va backend orasida qo'lda solishtirildi. Natijada **ikkita to'liq ishlamaydigan feature** va bitta dead-code duplikat topildi:

### X13. Jonli GPS kuzatuv (Live Tracking) butunlay ishlamas edi — ✅ BAJARILDI
- **Muammo:** Uch tomon bir-biriga mos kelmagan:
  1. Haydovchi (`DriverHomePage.tsx`) `'location:update'` event'ini `{latitude, longitude}` bilan yuborardi.
  2. Backend (`location.socket.js`) `'driver:location:update'` event'ini `{lat, lng, rideId}` bilan kutardi — mos kelmasligi sababli **hech qachon ishlamagan**.
  3. Yo'lovchi (`LiveTrackingModal.tsx`) `'location:driver_update'` event'ini kutardi, backend esa `'driver:location'` deb yuborardi.
- **Ta'sir:** Yo'lovchi safar davomida haydovchining xaritadagi joylashuvini **hech qachon** ko'ra olmagan — xarita doim boshlanish nuqtasida qolib qolgan, xatosiz va sezilmasdan.
- **Tuzatish:** Uchala tomon ham backend'ning haqiqiy kontraktiga moslashtirildi (`driver:location:update` → `{lat, lng, rideId}` → backend → `driver:location` → `{lat, lng, driverId, timestamp}`). Haydovchi tomonida `activeRideIdRef` orqali joriy qabul qilingan safar ID'si GPS watcher'ni qayta ishga tushirmasdan real-vaqtda uzatiladi.

### X14. Foydalanuvchi/haydovchi "online" holati 35 soniyadan keyin noto'g'ri "offline"ga aylanardi — ✅ BAJARILDI
- **Muammo:** Backend (`presence.socket.js`) `online:{userId}` Redis kalitini 35 soniyalik TTL bilan saqlaydi va uni faqat mijoz `'ping'` yuborganda yangilaydi. Frontend (`SocketContext.tsx`) esa **hech qachon `'ping'` yubormasdi**.
- **Ta'sir:** Har qanday ulangan foydalanuvchi 35 soniyadan keyin admin panelning "Online foydalanuvchilar" ro'yxatidan tushib qolardi, garchi ular hali ham faol ulangan bo'lsa ham.
- **Tuzatish:** `SocketContext.tsx`ga har 25 soniyada `'ping'` yuboruvchi interval qo'shildi (komponent unmount/socket almashinganda tozalanadi).

### X15. `presence.socket.js`da `chat.socket.js` bilan dublikat, ishlatilmaydigan "typing" handler'lari — ✅ BAJARILDI
- **Muammo:** Ikki alohida socket modul (`chat.socket.js` va `presence.socket.js`) bir xil `typing:start`/`typing:stop` event'lariga o'z handler'ini ro'yxatdan o'tkazgan edi. `chat.socket.js`ning versiyasi frontend kutgan `typing:update` event'ini to'g'ri yuborardi; `presence.socket.js`ning versiyasi esa alohida Redis kalit yozib, hech kim o'qimaydigan `typing:start`/`typing:stop` event'larini translyatsiya qilardi.
- **Tuzatish:** `presence.socket.js`dagi dublikat handler'lar va ular bilan bog'liq ishlatilmaydigan Redis tozalash kodi olib tashlandi. Yozish/o'qish yuki kamaydi, kod tushunarli bo'ldi.

### X16. Yo'lovchi tomonida safar holati (`accepted`→`in_progress`→`completed`) real-vaqtda yangilanmasdi — ✅ BAJARILDI
- **Muammo:** `OffersListPage.tsx`dagi "4-bosqichli progress" ko'rsatkichi faqat sahifa birinchi ochilganda olingan `rideDetails` ma'lumotiga tayanardi. Backend `ride:status_updated`/`ride:completed` socket event'larini yuborsa ham, sahifa ularni tinglamasdi.
- **Ta'sir:** Haydovchi safarni "yo'lda" yoki "yakunlandi" deb belgilasa ham, yo'lovchi ekranida sahifani qayta yuklamaguncha hamon "Qabul qilindi" (3-bosqich) ko'rinib turardi.
- **Tuzatish:** `ride:status_updated` va `ride:completed` uchun listener qo'shildi — ular `rideDetails` so'rovini bekor qilib (invalidate) qayta yuklaydi, safar yakunlanganda esa toast xabar ko'rsatiladi.

## 🟢 Kelajakda (texnik qarz, shoshilinch emas)

### X7. `bcryptjs` ishlatilmaydi
- User modelida parol maydoni yo'q (faqat OTP orqali autentifikatsiya), lekin `bcryptjs` paketi hali ham `package.json`da. Agar kelajakda parol-asosli login qo'shilmasa, paketni olib tashlash mumkin (kichik tozalash).

### X8. Test qamrovi deyarli yo'q
- Batafsil: `03-YANGI-FUNKSIYALAR-BACKLOG.md` 4.2-band va `06-ROADMAP-BOSQICHLARI.md`.

### X9. Local disk file storage
- Batafsil: `03-YANGI-FUNKSIYALAR-BACKLOG.md` 4.4-band.

---
**Ustuvorlik tartibi Bosqich 0 uchun:** X1 → X2 → X3 → X4 → X5 → X6. X2–X6 va X10–X16 2026-07-29 kunida bajarildi (barcha avtomatik testlar va TypeScript tekshiruvi toza o'tdi). Eng qiymatli topilmalar — X13 (jonli kuzatuv butunlay ishlamas edi) va X14 (online holat 35 soniyada yo'qolib qolardi) — mavjud kodda uzoq vaqtdan beri sezilmasdan yotgan real funksional buglar edi. **Faqat X1 sizning qo'lingizda qoladi.**
