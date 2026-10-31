# P4/п.15 — Підготовка до EAS Build (конфіг, без запуску збірки)

Контекст: CcallApp (Expo SDK 57, RN 0.86, Expo Router, React Compiler). Прочитай `ROADMAP.md` (пп. 9, 14, 15, 16, F3). Зараз 610 тестів / 59 наборів, tsc 0, lint 0 помилок (2 старі warning'и в `i18n/index.ts` — норма) — не зламати. Мета кроку: щоб користувач міг одним набором команд зробити **Android development-білд** (а пізніше — iOS і production) через EAS. Сам білд і логін роблю Я (потрібні мої облікові дані) — тут тільки підготовка репозиторію.

## Жорсткі обмеження
- НЕ роби `git commit` / `git push`, не чіпай CI (`.github`), не читай і не друкуй `.env`.
- НЕ запускай `eas login`, `eas init`, `eas build`, `eas credentials` і взагалі нічого, що потребує облікових даних Expo/Apple/Google або створює проєкт на серверах Expo. НЕ вигадуй і НЕ вписуй `extra.eas.projectId`, `owner`, Apple Team ID, шляхи до ключів — їх додасть `eas init` на моєму боці.
- Єдина нова залежність, яку дозволено: `expo-dev-client` (через `npx expo install expo-dev-client`, щоб версія відповідала SDK 57). `eas-cli` НЕ додавати в `package.json` (ставиться глобально / через `npx`). `expo-updates`, Sentry, HealthKit/Health Connect бібліотеки, RevenueCat — НЕ додавати (окремі кроки).
- Не змінюй код застосунку (`src/`), міграції, локалі. Дозволені зміни: `app.json`, новий `eas.json`, `package.json`/`package-lock.json` (лише для `expo-dev-client`), `.gitignore`, новий файл `BUILD.md`, `ROADMAP.md`, один новий тест конфігурації.

## Рішення користувача
- Спершу Android (development-білд для емулятора/пристрою), iOS — пізніше, коли з'явиться платний Apple Developer Program. Конфіг готуй для ОБОХ платформ, але перший білд буде Android.
- Ідентифікатор застосунку: `com.danilpufik.ccallapp` (і `ios.bundleIdentifier`, і `android.package`). Не змінювати без мене.

## Що зробити
1. **`app.json`** (збережи наявні ключі та плагіни, нічого не видаляй):
   - `ios.bundleIdentifier` та `android.package` = `com.danilpufik.ccallapp`.
   - `ios.infoPlist.ITSAppUsesNonExemptEncryption = false` (застосунок використовує лише стандартне HTTPS-шифрування; це прибирає питання про експорт-комплаєнс при кожній збірці).
   - Версії: залишити `version: "1.0.0"`; `ios.buildNumber` / `android.versionCode` НЕ задавати вручну — ними керуватиме EAS (`appVersionSource: remote`).
   - Не додавай `runtimeVersion`/`updates` (немає `expo-updates`).
2. **`expo-dev-client`**: `npx expo install expo-dev-client`. Перевір, що це єдина зміна залежностей (`git diff package.json` / lock). Зафіксуй у `BUILD.md`, що після додавання dev-client `npx expo start` за замовчуванням орієнтується на development-білд, а **Expo Go** лишається доступним через `npx expo start --go` (перевір, що цей прапорець існує в SDK 57: `npx expo start --help`; якщо ні — опиши точну актуальну команду/клавішу `s` у терміналі, не вгадуй).
3. **`eas.json`** (мінімальний і прозорий, з коментарями поза JSON — у `BUILD.md`):
   - `cli`: `{ "version": ">= 16.0.0", "appVersionSource": "remote" }` (перевір, яка версія `eas-cli` актуальна: `npx eas-cli --version` — це не потребує логіну; підстав реальну нижню межу).
   - `build.development`: `developmentClient: true`, `distribution: "internal"`, `android.buildType: "apk"`, `ios.simulator: false`.
   - `build.preview`: `distribution: "internal"`, `android.buildType: "apk"` (збірка без dev-клієнта для перевірки «як у проді»).
   - `build.production`: `autoIncrement: true`, `android.buildType: "app-bundle"`.
   - `submit.production: {}` (порожньо, без ключів).
   - Нічого секретного в `eas.json`; змінні середовища для білда (Supabase URL/anon key) — окремо, див. п. 5.
4. **`.gitignore`**: переконайся, що `/android`, `/ios` (результат `expo prebuild`), `.expo/`, `*.keystore`, `*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `google-services.json`/`GoogleService-Info.plist` (на майбутнє) ігноруються. Додай лише відсутнє.
5. **Змінні середовища для білда** (важливо: EAS-білд НЕ бачить локальний `.env`): переглянь, як застосунок читає Supabase-конфіг (`src/lib/supabase.ts`; зазвичай `process.env.EXPO_PUBLIC_*`). Опиши в `BUILD.md`, які саме змінні потрібно створити в EAS (`eas env:create` / `eas secret:create` — перевір, яка команда актуальна для поточного `eas-cli`: `npx eas-cli env:create --help`), з якою видимістю (`EXPO_PUBLIC_*` потрапляють у клієнтський бандл — це нормально для Supabase URL і **anon** ключа; НІКОЛИ не `service_role`), для яких профілів. НЕ друкуй і НЕ читай значення з `.env` — лише назви змінних із коду.
6. **Перевірка конфігурації без облікових даних**:
   - `npx expo-doctor` (покажи вивід; нерелевантні попередження поясни; реальні проблеми виправ, якщо вони в межах дозволених файлів).
   - `npx expo config --type public` — переконайся, що ідентифікатори видно і JSON валідний.
   - `npx expo prebuild --platform android --no-install --clean` (за можливості в тимчасовій копії або з видаленням згенерованих `android/`/`ios/` після перевірки, щоб вони не залишились у робочому дереві): перевіряє, що config-плагіни (`expo-router`, `expo-camera`, `expo-notifications`, `expo-splash-screen`, `expo-localization`, `expo-dev-client`) коректно застосовуються. Якщо prebuild недоступний без мережі/інструментів — чесно напиши це у звіті, не вигадуй результат.
7. **Тест конфігурації** `src/config/app-config.test.ts` (або поряд з іншими `lib`-тестами; обери місце за конвенцією проєкту): читає `app.json` та `eas.json` як JSON і перевіряє: обидва ідентифікатори збігаються між собою і відповідають reverse-domain regex; `eas.json` має профілі `development`/`preview`/`production`; `development.developmentClient === true`; `android.buildType` — `apk` для development і preview, `app-bundle` для production; в `eas.json` немає ключів, що схожі на секрети (`password`, `secret`, `token`, `keystore` у значеннях); `app.json` містить `ITSAppUsesNonExemptEncryption === false`. Не залежить від мережі.
8. **`BUILD.md`** (українською, коротко й по кроках) — інструкція для мене, що виконується у PowerShell у `D:\CcallApp`: (a) створити безкоштовний акаунт на expo.dev; (b) `npm install -g eas-cli` (або `npx eas-cli …`); (c) `eas login`; (d) `eas init` (створить проєкт і допише `extra.eas.projectId` в `app.json` — підкажи, що цю зміну треба закомітити); (e) додати змінні середовища (див. п. 5); (f) `eas build --platform android --profile development` (скільки це триває, де брати посилання/QR на APK, як встановити на емулятор — `adb install` або перетягнути APK в емулятор); (g) запуск: `npx expo start` і відкрити dev-клієнт на емуляторі; (h) як повернутись до Expo Go; (i) що потрібно для iOS пізніше (Apple Developer Program ≈ $99/рік, `eas device:create`, `eas build --platform ios --profile development`), і що **iPhone без платного акаунта НЕ може запускати EAS-білди** — тільки Expo Go. Окремо одним абзацом: які функції НЕ працюють в Expo Go і потребують dev-клієнта (кроки з HealthKit/Health Connect, покупки), щоб було зрозуміло, навіщо це все.
9. **`ROADMAP.md`**: у п. 15 познач «конфіг готовий (виконано в коді), білд і `eas init` — за користувачем»; прибери зайві згадки «eas.json відсутній»; у п. 20 (F3) вкажи, що наступний крок — кроки/Health Connect після першого успішного білда. Оновлена кількість тестів.

## Перевірка (обов'язково)
- `tsc` / `lint` / `jest --ci` зелені (кількість тестів і наборів; Jest завершується сам).
- 2 «мутаційні» перевірки для тесту конфігурації (зламав → тест упав → повернув): (1) розбіжність `bundleIdentifier` і `package`, (2) `android.buildType` у `production` = `apk`.

## Звіт у кінці (А–H)
A. Зміни по файлах (+ повний текст `eas.json` і diff `app.json`). B. Нові залежності (має бути лише `expo-dev-client`, з версією). C. tsc / lint / jest. D. Мутаційні перевірки. E. Рішення й відхилення від ТЗ (зокрема: актуальні команди `eas env:*`, прапорець Expo Go, нижня межа `cli.version`). F. Що НЕ перевірено (не виконувались `eas login/init/build`; чи реально збереться APK — невідомо; `expo-doctor`/prebuild — що вдалося запустити, що ні). G. Відкладено (Sentry + source maps, `expo-updates`/OTA, iOS-креденшіали, production-метадані, Health Connect/HealthKit, RevenueCat, брендинг іконок п. 14). H. Що я маю зробити вручну (покроково, команди для PowerShell).
