# P5/D1 — Дизайн-система: токени, типографіка, базові компоненти (редизайн, пакет 1 з 5)

Контекст: CcallApp (Expo SDK 57, RN 0.86, Expo Router, React Compiler, i18n 11 мов). Затверджений напрямок — **«спокійний мінімалізм, зелений акцент»** (макет погоджено користувачем). Прочитай `ROADMAP.md` (розділ про редизайн/D), `src/constants/theme.ts`, `src/components/themed-text.tsx`, `themed-view.tsx`, `src/hooks/use-theme.ts`, `use-effective-color-scheme.ts`, `src/components/form/{segmented-control,number-field}.tsx`, `src/components/auth/auth-field.tsx`, `src/components/today/progress-bar.tsx`, `src/components/app-tabs.tsx`, `app-tabs.web.tsx`, `src/app/_layout.tsx`. Зараз 610 тестів / 59 наборів, tsc 0, lint 0 помилок (2 старі warning'и в `i18n/index.ts` — норма) — не зламати.

Це ПЕРШИЙ із п'яти пакетів редизайну: D1 — фундамент (токени + базові компоненти + оболонка навігації). Екрани (Сьогодні, Додати їжу, Прогрес, План/Покупки/Рецепти, Налаштування/Авторизація/Онбординг) переписуватимуться в D2–D5 — зараз їх НЕ перероблюй і не міняй розкладку. Але новий вигляд має «підхопитись» наявними екранами автоматично там, де вони використовують токени.

## Жорсткі обмеження
- НЕ роби `git commit` / `git push`, не чіпай CI (`.github`), не читай і не друкуй `.env`. Міграцій немає, `supabase/` не чіпати.
- Нових npm-залежностей НЕ додавати. Шрифт — **системний** (як зараз: SF на iOS, Roboto на Android); жодних кастомних шрифтів у D1.
- Усі наявні назви токенів (`text`, `background`, `backgroundElement`, `backgroundSelected`, `textSecondary`, `chart1..3`, `chartTarget`) ЛИШАЮТЬСЯ (від них залежить увесь застосунок) — змінюються лише їхні значення. Нові токени додаються.
- Нові тексти в D1 не потрібні (UI-примітиви без власних рядків). Якщо все ж знадобиться ключ — `uk.json` + усі 11 мов.
- Не змінюй бізнес-логіку, мутації, запити, роутинг.

## Токени кольорів (`src/constants/theme.ts`) — точні значення
Додай нові ключі в `Colors.light` і `Colors.dark` (обидві теми мають ІДЕНТИЧНИЙ набір ключів — `ThemeColor` виводиться з перетину):

| токен | light | dark | призначення |
|---|---|---|---|
| `background` | `#F6F7F4` | `#0E1512` | фон екрана |
| `backgroundElement` | `#FFFFFF` | `#161F1A` | поверхня картки/поля (legacy-ім'я «surface») |
| `backgroundSelected` | `#E2F0E8` | `#1B3328` | виділений стан (легасі; м'яка зелена заливка) |
| `muted` | `#EEF1EC` | `#1D2822` | треки прогрес-барів, сегмент-контроль, приглушені блоки |
| `border` | `#E2E6DF` | `#26332C` | межа 1 px карток/полів/роздільників |
| `text` | `#18211C` | `#E9F0EB` | основний текст |
| `textSecondary` | `#5A6760` | `#9BA9A1` | вторинний текст |
| `primary` | `#2F7D5B` | `#5CBB8B` | акцент: головні кнопки, активний таб, прогрес калорій |
| `primarySoft` | `#E2F0E8` | `#1B3328` | м'які кнопки/чіпи/виділення |
| `onPrimary` | `#FFFFFF` | `#08170F` | текст/іконки на `primary` |
| `onPrimarySoft` | `#1F5A41` | `#8FD9B2` | текст/іконки на `primarySoft` |
| `protein` | `#4A78B0` | `#7FA6D6` | білки |
| `carbs` | `#B8822A` | `#E0B557` | вуглеводи |
| `fat` | `#C0674F` | `#E08A72` | жири |
| `danger` | `#C4423A` | `#F07A72` | помилки, перевищення, видалення |
| `chart1` | = `protein` | = `protein` | (легасі) |
| `chart2` | = `carbs` | = `carbs` | (легасі) |
| `chart3` | = `fat` | = `fat` | (легасі) |
| `chartTarget` | `#8A958E` | `#7E8C84` | лінія цілі на графіках |

Примітка: `chart1/2/3` мають бути посиланнями на ті самі значення (змінні `protein`/`carbs`/`fat`), а не копіями, щоб не розійшлись. Старі коментарі в `theme.ts` про «chart tokens retunable» онови відповідно.

Додай константи (поряд зі `Spacing`, який НЕ змінюється):
- `Radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const`
- `Layout = { screenPadding: 20, cardGap: 12, cardPadding: 16, cardPaddingLarge: 20, minTouch: 44, controlHeight: 48, controlHeightSmall: 40 } as const`

## Типографіка (`themed-text.tsx`)
Системний шрифт. Нова шкала (розмір/інтерліньяж/вага; після зміни перевір, що старі `type` не «розвалили» розкладку — це ключове):
- `display`: 44/48, 600, letterSpacing −0.02em (великі цифри калорій/ваги) — НОВИЙ тип.
- `title`: 28/34, 600, −0.01em (БУЛО 48/52 — перевір, де використовується `type="title"`, особливо онбординг/авторизація, і що там нічого не обрізається).
- `subtitle`: 22/28, 600 (БУЛО 32/44 — використовується як заголовок картки; зменшення навмисне).
- `headline`: 18/24, 600 — НОВИЙ (заголовки секцій: «Сніданок»).
- `default`: 16/24, 400 (БУЛО 500).
- `small`: 14/20, 500 (без змін).
- `smallBold`: 14/20, 700 → 600 (з 700 на 600 для м'якшого вигляду).
- `caption`: 13/18, 500 — НОВИЙ (підписи, допоміжні рядки).
- `label`: 12/16, 600, letterSpacing 0.04em, **без** автоматичного uppercase (регістр задає викликаючий) — НОВИЙ.
- `link`/`linkPrimary`/`code` — збережи, але `linkPrimary` має брати колір `primary` (тема), а не хардкод `#3c87f7`/синій.
- Новий булевий проп `numeric` → `fontVariant: ['tabular-nums']` (для цифр, що змінюються).
Весь `ThemedText` лишається сумісним зі старими викликами.

## Базові компоненти (`src/components/ui/`) — нові, з тестами де є чиста логіка
Усі беруть кольори ТІЛЬКИ з `useTheme()`/токенів (жодних хардкод-hex), розміри — з `Spacing`/`Radius`/`Layout`. Усі інтерактивні — з `accessibilityRole` і мінімальною зоною дотику `Layout.minTouch`.
1. **`Card`**: `ThemedView type="backgroundElement"`, `borderWidth: 1`, `borderColor: border`, `borderRadius: Radius.lg`, `padding: Layout.cardPadding` (проп `padded?: 'default' | 'large' | false`), без тіней. Проп `selected?` → межа `primary`. Приймає `style`.
2. **`Button`**: варіанти `primary` (фон `primary`, текст `onPrimary`), `secondary` (фон `backgroundElement`, межа `border`, текст `text`), `soft` (фон `primarySoft`, текст `onPrimarySoft`), `ghost` (прозорий, текст `primary`), `danger` (прозорий, текст `danger`); розміри `md` (висота `controlHeight` 48, радіус `Radius.md`) і `sm` (висота `controlHeightSmall` 40); `fullWidth`, `disabled` (opacity 0.5 + блокування), `loading` (замінює текст на `...` як у решті застосунку, без нових спінерів), `pressed` (opacity 0.85). Текст — `ThemedText type="smallBold"` (sm) / 16/600 (md; додай стиль без нового типу, якщо треба).
3. **`Chip`**: пігулка (`Radius.pill`), висота 36, `selected` → фон `primary` + `onPrimary` (або `primarySoft` + `onPrimarySoft` для `tone="soft"`), неактивний → `backgroundElement` + межа `border`; `accessibilityState.selected`.
4. **`ListRow`**: рядок списку — заголовок + опційний підзаголовок (`caption`, `textSecondary`) ліворуч, значення/дії праворуч (`numeric`), мін. висота 48, роздільник `border` (проп `divider`), опційний `onPress`.
5. **`SectionHeader`**: `headline` ліворуч + опційний `caption`/дія праворуч.
6. Додай `index.ts`-реекспорт (`src/components/ui/index.ts`) для нових примітивів, `collapsible.tsx` лишається.
7. Перепиши під нову дизайн-систему наявні компоненти, **зберігши їхні публічні пропси**:
   - `SegmentedControl` (`components/form/segmented-control.tsx`): контейнер `muted`, радіус `Radius.md`, padding 3, gap 2; активний сегмент — `backgroundElement` + межа `border` (як у макеті), неактивний прозорий з `textSecondary`; висота сегмента 38; `accessibilityRole="button"` + `selected`.
   - `NumberField` та `AuthField` (`components/auth/auth-field.tsx`): підпис `caption` `textSecondary` над полем, поле висотою 48, фон `background` (інвертований до картки — як у макеті «Назва продукту»), межа `border`, радіус `Radius.md`, горизонтальний padding 14; при помилці — межа `danger` + текст помилки `danger` (замість `#E5484D`); при фокусі — межа `primary`. Не змінюй їхні пропси і поведінку (`multiline` в AuthField збережи).
   - `ProgressBar` (`components/today/progress-bar.tsx`): додай необов'язкові пропси `variant?: 'primary' | 'protein' | 'carbs' | 'fat'` (колір заповнення; за замовчуванням `primary`) і `thickness?: 'regular' | 'thin'` (8 / 6 px), трек — `muted`, радіус пігулки; рядок підпису — ліворуч `caption` жирніший (`text`), праворуч значення `caption` `textSecondary` з `numeric`; при `consumed > target` (і `target > 0`) заповнення стає `danger` (ширина кліпається до 100%). Старі виклики (`label/consumed/target/unit`) продовжують працювати і виглядають як новий «primary regular».
8. **Оболонка навігації**:
   - `app-tabs.tsx` (native): `backgroundColor` = `backgroundElement`, активний колір/tint = `primary`, неактивний = `textSecondary`, індикатор = `primarySoft` (перевір точні назви пропсів `NativeTabs` для SDK 57 у типах, не вгадуй; якщо якийсь проп недоступний — скажи у звіті).
   - `app-tabs.web.tsx`: ті ж кольори; активний таб `primary`.
   - `_layout.tsx`: у `screenOptions`/`contentStyle` для Stack фон = `background`; заголовки (`headerStyle`, `headerTintColor`, `headerTitleStyle`) з токенів теми, без тіні/нижньої межі, де це підтримується; модалки — той самий фон. StatusBar-стиль відповідає ефективній темі. Не змінюй список маршрутів і опції presentation.
9. Прибери з коду примітивів/оболонки хардкод-кольори (`#E5484D`, `#208AEF`, `#888888`, `#3c87f7`, `#30A46C` тощо) **у файлах, які ти торкаєшся в D1**. Інші екрани (де `#E5484D` ще є) лишаються до своїх пакетів D2–D5; але додай у `theme.ts` коментар/чек-лист або у `ROADMAP.md` — «залишок хардкод-кольорів: N входжень у K файлах» (порахуй `grep`ом після робіт).

## Тести (обов'язково)
- `src/constants/theme.test.ts`:
  - обидві теми мають однаковий набір ключів і всі значення — валідні `#RRGGBB`;
  - **контраст** (WCAG, чиста функція `contrastRatio(hexA, hexB)` у `src/lib/color-contrast.ts` + свій тест із відомими парами: чорне/біле = 21, однакові = 1): для кожної теми — `text`/`background`, `text`/`backgroundElement`, `textSecondary`/`background`, `textSecondary`/`backgroundElement`, `onPrimary`/`primary`, `onPrimarySoft`/`primarySoft`, `danger`/`background`, `danger`/`backgroundElement`, `primary`/`background` — **≥ 4.5**; графічні кольори `primary`, `protein`, `carbs`, `fat`, `chartTarget` проти `backgroundElement` — **≥ 3.0**. Якщо якась пара з таблиці вище не проходить, **мінімально** підкоригуй значення (темніше/світліше в межах того ж відтінку), запиши у звіті, яке саме і чому — не послаблюй пороги.
  - `chart1/2/3` дорівнюють `protein/carbs/fat` у обох темах.
- Чиста логіка `ProgressBar` (відсоток, клампінг, `isOver`) винеси у `progress-ratio.ts` + тест (target 0, consumed > target, від'ємні).
- `Button`: чиста функція вибору кольорів за варіантом/станом (`getButtonColors(variant, disabled, theme)`) + тест на всі 5 варіантів.
- Усі наявні 610 тестів лишаються зеленими; `locales.test`/`key-usage` не зачіпати без потреби.
- 3 «мутаційні» перевірки (зламав → тест упав → повернув): (1) змінити значення `carbs` на надто світле → контраст-тест падає; (2) розсинхронізувати набір ключів у `dark` → тест ключів падає; (3) прибрати клампінг ширини в `progress-ratio` або умову `isOver`.
- Покажи фінальні `tsc` / `lint` / `jest --ci` (кількість тестів і наборів; Jest завершується сам).
- Онови `ROADMAP.md`: запис D1 у стилі попередніх («виконано в коді, не клікано вживу»), нові токени/компоненти, актуальна кількість тестів і «залишок хардкод-кольорів».

## Звіт у кінці (А–H)
A. Зміни по файлах (+ фінальна таблиця токенів з усіма корекціями контрасту). B. Нові залежності (має бути «жодних»). C. tsc / lint / jest. D. Мутаційні перевірки. E. Рішення й відхилення від ТЗ (які `type` ThemedText змінили розмір і де їх використовують — перелік екранів, на які треба глянути оком; що не вдалось у NativeTabs). F. Що НЕ перевірено (вживу не клікано; web і native-таби; на пристрої). G. Відкладено (екрани D2–D5, брендинг іконок п. 14, кастомні шрифти). H. Що я маю подивитись вручну (які екрани найімовірніше «поїхали» через зміну `title`/`subtitle`/`default`).
