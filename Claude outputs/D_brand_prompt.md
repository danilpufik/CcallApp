# Брендинг: застосунок «Mera» (п.14) — іконки, сплеш, фавікон, назва

Контекст: застосунок перейменовується з «CcallApp» на **Mera**. Нове лого вже намальоване (зелена шкала-прогрес з листком) і лежить у `assets/branding/`. Твоє завдання — підключити його замість шаблонних Expo-ассетів і змінити видиму назву.

Нічого не комітити і не пушити, не чіпати CI, не читати/не друкувати `.env`, не застосовувати міграції.

## Гігієна контексту (щоб сесія не вилітала)
- Не читай ROADMAP.md повністю (~106 КБ) і locale JSON повністю. Для ROADMAP — `grep -n` + вставка через sed/скрипт.
- Не запускай `expo start`. Веб-перевірка: `timeout 120 npx expo export --platform web --output-dir /tmp/web-smoke`.
- Читай лише ті файли, які змінюєш.

## Що вже лежить (НЕ перемальовувати, НЕ змінювати вміст файлів)
`assets/branding/`: `icon.png` (1024, без прозорості), `android-icon-foreground.png`, `android-icon-background.png` (суцільний зелений), `android-icon-monochrome.png`, `splash-icon.png` (білий знак на прозорому), `favicon.png` (48), `favicon-192.png`, `mera-icon.svg` (джерело).
Фірмовий колір: `#2F7D5B`.

## Кроки

1. **Ассети.** Скопіюй (перезапиши) у `assets/images/`: `icon.png`, `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`, `splash-icon.png`, `favicon.png`. Перевір розміри командою `file` (мають лишитися 1024×1024 / 48×48). Папку `assets/branding/` залиш як джерело.

2. **app.json** (читай лише його):
   - `expo.name` → `"Mera"`.
   - **НЕ змінюй** `slug`, `scheme`, `ios.bundleIdentifier`, `android.package`, EAS project id — це ідентифікатори, їх зміна ламає збірки/магазини. Якщо щось з цього містить «ccall» — просто повідом у звіті.
   - `expo-splash-screen` плагін: `backgroundColor` → `#2F7D5B` (і для `dark`, якщо є окремий блок — теж `#2F7D5B`), зображення `splash-icon.png`, `imageWidth` ~200 (лиши існуюче значення, якщо розумне).
   - `android.adaptiveIcon`: `foregroundImage`, `backgroundImage`/`backgroundColor` (`#2F7D5B`), `monochromeImage` вказують на нові файли.
   - `web.favicon` → `./assets/images/favicon.png`; якщо є `web.name/shortName/themeColor/backgroundColor` — name/shortName «Mera», themeColor `#2F7D5B`.

3. **SPLASH_BACKGROUND.** У `src/constants/brand.ts` постав `SPLASH_BACKGROUND = '#2F7D5B'` — РІВНО те саме, що в app.json (змінюються разом). Онови тест, який це звіряє (якщо є), щоб він порівнював реальні значення, а не хардкод.

4. **Видима назва «CcallApp» → «Mera».** `grep -rn "CcallApp"` по `src`, `app.json`, `package.json` (лише `name`-поле НЕ чіпай — це ім'я пакета), `public/` або web-шаблону, `README`. Замінюй тільки те, що бачить користувач (заголовки, About, title/meta веб-сторінки, manifest, тексти в i18n). Правила i18n: ключі в усіх 11 мовах (uk,en,es,de,fr,pl,pt,it,tr,nl,cs), кирилиця лише в uk.json, parity-тести мають проходити. Назва «Mera» однакова в усіх мовах.
   - Web: `<title>`, manifest name/short_name, `theme-color` `#2F7D5B`, apple-touch-icon/icon-192 → `favicon-192.png` (або `icon.png`, якщо web-шаблон так підключає).

5. **Шаблонні ассети.** Для кожного файлу в `assets/images/` (`expo-badge*.png`, `expo-logo.png`, `logo-glow.png`, `react-logo*.png`, `tutorial-web.png`, `tabIcons/*`, а також `assets/expo.icon/`) зроби `grep -rn` на використання. **Видаляй лише ті, що ніде не використовуються.** Якщо `tabIcons/*` використовуються в табах — НЕ видаляй і НЕ чіпай (це окрема задача), просто згадай у звіті. `assets/expo.icon/` (iOS Icon Composer) — не видаляй і не змінюй, лише повідом у звіті, що там ще шаблонна іконка.

6. **ROADMAP.md.** Додай короткий запис «Брендинг п.14 — Mera» (що замінено, SPLASH_BACKGROUND=#2F7D5B, що НЕ змінено: slug/scheme/bundle id, що лишилось: expo.icon, tabIcons). Вставка через `grep -n` + sed/скрипт.

## Перевірки
`npx tsc --noEmit`, `npm run lint` (0 помилок, допустимі 2 старі warning-и), `npx jest --ci --runInBand`, `timeout 120 npx expo export --platform web --output-dir /tmp/web-smoke`. Додатково: `grep -rn "208AEF" src app.json` — має бути порожньо; `grep -rn "CcallApp" src app.json` — лише технічні (не видимі) входження.

## Звіт (рубрики)
A. Які файли змінено/видалено.
B. Значення з app.json після змін (name, splash, adaptiveIcon, favicon) + підтвердження, що slug/scheme/bundle id не змінено.
C. Де замінено видиму назву «CcallApp» → «Mera».
D. Які шаблонні ассети видалено, які лишено і чому.
E. Числа: tsc / lint / jest / expo export.
F. Що користувачу перевірити очима (іконка на телефоні, сплеш, вкладка браузера, PWA-встановлення) і що лишилось (expo.icon, tabIcons, bundle id).
