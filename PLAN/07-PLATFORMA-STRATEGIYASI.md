# 07 — Platforma Strategiyasi: Capacitor vs Expo

## Joriy holat

| Mezon | `yol-yolakay-frontend` (Capacitor) | `yol-yolakay-mobile` (Expo) |
|---|---|---|
| Sahifalar soni | 15 ta to'liq ishlaydigan | 0 ta (faqat placeholder) |
| Backend bilan ulanish | To'liq (barcha asosiy oqimlar) | Faqat API-client qatlami tayyor, ekran yo'q |
| Xarita | Leaflet + Nominatim (ishlaydi) | Yo'q (kutubxona ham o'rnatilmagan) |
| Navigatsiya | React Router (ishlaydi) | React Navigation o'rnatilgan, lekin ulanmagan |
| i18n | 4 til to'liq | O'rnatilgan, sozlanmagan |
| Git holati | Versiyalashtirilmagan (`.git` yo'q!) | 1 ta commit, asosiy kod hali commit qilinmagan |
| Native imkoniyatlar | Capacitor plagin orqali (hozircha push/splash o'rnatilmagan) | To'liq native (RN) — background GPS, chuqur native integratsiya osonroq |

## Tahlil

**Capacitor yondashuvi** — bitta React kod bazasi web + Android (+ potentsial iOS) uchun ishlatiladi. Afzalligi: tezlik (bitta joyda tuzatish — hammasida ishlaydi), hozir 90% tayyor. Kamchiligi: chuqur native funksiyalar (masalan, ilova yopiq bo'lganda background'da GPS kuzatish, murakkab native animatsiyalar) WebView orqali cheklangan yoki qo'shimcha plagin talab qiladi.

**Expo/React Native yondashuvi** — to'liq native performance va API kirish imkoni, lekin hozir **noldan boshlash darajasida** (0 ta ekran). Barcha 15+ sahifani, xarita kutubxonasini, navigatsiyani noldan yozish kerak bo'ladi — bu Capacitor ilovasini "portlash" emas, balki **parallel to'liq loyiha**.

## Tavsiya

**Qisqa-o'rta muddatda (Bosqich 0-2): Capacitor asosiy va yagona mobil kanal bo'lib qoladi.**

Sabab:
1. MVP tezroq chiqishi kerak — Expo'ni noldan qurish oylab vaqt qo'shadi, biznes uchun foyda keltirmaydi (Capacitor allaqachon Android'da ishlaydi).
2. Hozircha loyihaga background GPS kuzatuv yoki boshqa chuqur native funksiya talab qilinmaydi — Capacitor buni yetarlicha qoplaydi.
3. Ikkita mobil kodni parallel qo'llab-quvvatlash (bugfix'larni ikki joyda qilish) — resurslarni behuda sarflaydi, ayniqsa kichik jamoa uchun.

**Bosqich 3'da qayta ko'rib chiqish kerak bo'lgan savollar:**
- Foydalanuvchi fikr-mulohazasi Capacitor'ning ishlash tezligi/UX'idan norozimi?
- Chuqur native funksiya (masalan, ilova fonda ishlaganda ham haydovchi joylashuvini kuzatish) biznes uchun zarurmi?
- Agar ikkalasiga ham "ha" bo'lsa — Expo'ga to'liq investitsiya qilish oqlanadi, aks holda Expo loyihasini arxivlash yoki minimal saqlash tavsiya etiladi.

## Amaliy qadam (hoziroq qilinishi mumkin, arzon)

`yol-yolakay-mobile` git holatini tartibga solish: hozirgi uncommitted holatdagi ish (`src/`) commit qilib qo'yish kerak — hech bo'lmaganda kelajakda qaytib kelinganda ish yo'qolmaydi. Bu Bosqich 0 bilan bir vaqtda, 10 daqiqalik ish.
