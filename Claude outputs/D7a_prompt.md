# D7a — Видалення з діалогом, прибрати приклади у полях, вирівнювання на широких екранах

Нічого не комітити і не пушити, не чіпати CI, не читати/не друкувати `.env`, без міграцій і без нових залежностей. Усі користувацькі тексти — через i18n (11 мов: uk,en,es,de,fr,pl,pt,it,tr,nl,cs; parity-тести мають проходити; кирилиця лише в uk.json).

Працюй ТРЬОМА ЕТАПАМИ A → B → C. Після кожного етапу зупинись, виведи короткий «Checkpoint X» (що змінено, tsc/lint/jest числа) і напиши «Waiting for "<наступна літера>"». Не переходь далі, поки я не напишу літеру.

## Гігієна контексту (щоб сесія не вилітала)
- Не читай ROADMAP.md повністю (~113 КБ) і locale JSON повністю. ROADMAP — тільки `grep -n` + вставка через sed/скрипт.
- Не запускай `expo start`. Веб-збірка: `timeout 120 npx expo export --platform web --output-dir /tmp/web-smoke`.
- Не запускай `prettier --write` (у проєкті немає конфіга — перетворить стиль файлів). Лапки одинарні.
- Читай лише ті файли, які змінюєш. Перед правкою файлу з переліку нижче — читай актуальний вміст з диска.

## Вже виправлено вручну на диску (НЕ відкочуй і не переписуй)
`src/components/ui/pressable-scale.tsx` (style-функція тепер розв'язується через власний `pressed`-state, бо `Animated.createAnimatedComponent` ігнорував функцію → на вебі всі кнопки втрачали стилі), `src/components/form/segmented-control.tsx` (індикатор стартує і при початковому `value === null`, перераховується при relayout), `src/components/form/number-field.tsx` (`outlineWidth: 0`), `src/components/today/water-card.tsx` (кнопка більше не вкладена в Pressable), `src/app/(tabs)/index.tsx` (`alignSelf: 'center'` + `width: '100%'`), `src/app/(tabs)/explore.tsx` (`styles.listRow` з paddingHorizontal у рядках BMI/статистики), `src/components/app-tabs.web.tsx` (`justifyContent: 'center'` у верхньої панелі вкладок).

---

## ЕТАП A — Діалог підтвердження замість двотапу «Видалити → Підтвердити»

Проблема: перший тап змінює слово «Видалити» на «Підтвердити» без пояснень, і воно саме скасовується через 3 с — незрозуміло. Рішення: єдиний діалог підтвердження.

### A1. Компонент `src/components/ui/confirm-dialog.tsx` (+ експорт в `ui/index.ts`)
- Власний діалог на RN `Modal` (`transparent`, `animationType="none"`; `Alert.alert` на вебі не працює). Працює однаково на вебі і на телефоні.
- Вигляд («спокійний мінімалізм»): напівпрозорий скрим (колір з токенів теми, не hex у компоненті), по центру `Card`-подібний блок `maxWidth` ~360, `Radius.lg`; заголовок (`smallBold`/`headline`), опис (`caption`, `textSecondary`), внизу два кнопки в ряд: «Скасувати» (`Button` secondary) і дієслово дії (`Button` з новим варіантом `danger`: фон `theme.danger`, текст `onPrimary`/відповідний токен). Кнопки однакової ширини, текст у кнопках по центру.
- Поведінка: тап по скриму = скасувати; Android Back / `Escape` на вебі = скасувати; фокус на кнопці «Скасувати» за замовчуванням (безпечніший дефолт); `accessibilityViewIsModal`, `role="alertdialog"` на вебі; `haptic.warning()` при відкритті.
- Анімація: поява скрима/блока `FadeIn` на `Duration.fast`, зникнення `FadeOut`; з `ReduceMotion.System`.
- Варіант `danger` додай у `button-colors.ts` (+ тест у `button-colors.test.ts`), тільки токени теми.
- Хук-обгортка `useConfirmDialog()` (або контекст-провайдер у `_layout.tsx` — обери простіше): `confirm({ title, message, confirmLabel, onConfirm })`, щоб екранам не тягнути стан модалки вручну.

### A2. Замінити всі двотап-видалення на діалог
Знайди через `grep -rn "useConfirmAction"` усі місця. Для кожного — діалог з конкретним текстом:
- видалення запису їжі, тренування, води (якщо є), інгредієнта рецепта, запису плану харчування, рецепта, пункту нагадувань;
- скидання списку покупок;
- вихід з акаунта і видалення акаунта (`settings.tsx`): тексти беруть наявні `confirm-messages.ts` (`signOutConfirm`, `deleteAccountConfirm`) — вони містять попередження про несинхронізовані зміни; покажи їх у тілі діалогу. Для видалення акаунта опис має чітко казати «це незворотно».
- Кнопка, що відкриває діалог, більше НЕ змінює свій напис. Для видалення в рядку — звичайний текст «Видалити» кольору `textSecondary` (або іконка), без «армування». Кнопка видалення акаунта — `danger`-стиль (контурна).
- Не викликати `router.back()` двічі; після підтвердженого видалення — та сама поведінка, що була.
- Якщо після заміни `useConfirmAction` ніде не використовується — видали хук і його тести (разом з ключами i18n, що стали непотрібні; key-usage тест вимагає видаляти їх з усіх 11 локалей одночасно). Якщо ще десь потрібен — лиши.
- Нові ключі i18n (потрібні в усіх 11 мовах): `common.cancel` (якщо ще нема), заголовки/тексти діалогів по сутностях (не робити 15 різних — достатньо 1 загального `confirm.deleteTitle` + `confirm.deleteMessage` з підстановкою назви об'єкта, окремо sign out і delete account).

### A3. Тести
- Чиста функція вибору тексту/варіанту діалогу (якщо виносиш) — з тестами.
- 3 «мутаційні перевірки»: (1) діалог не викликає `onConfirm` при скасуванні; (2) `danger` має інший фон ніж `primary`; (3) підтвердження викликає `onConfirm` рівно один раз. Зламай → тест падає → поверни.
- Якщо в devDependencies вже є `@testing-library/react-native` або `react-test-renderer`: додай тест, що `Button` рендерить Pressable зі стилем-НЕ-функцією (масив/об'єкт) і в зведеному стилі є `backgroundColor` (регресія на баг PressableScale). Якщо їх нема — пропусти, не додавай залежностей, лише згадай у звіті.

Після етапу A: `npx tsc --noEmit`, `npm run lint`, `npx jest --ci --runInBand`, `timeout 120 npx expo export --platform web --output-dir /tmp/web-smoke`. Виведи «Checkpoint A» і «Waiting for "B"».

---

## ЕТАП B — Прибрати «приклади» у полях введення

Користувач не хоче сірих прикладів у полях (`0`, `25`, `170`, `70`, `12`, `100`, `1`, `154`, `30`, `5`, `7` тощо). Поле має бути порожнім, а підпис — над полем (label).

1. `grep -rn "placeholder" src/app src/components --include=*.tsx` і прибери `placeholder` з усіх ЧИСЛОВИХ полів (онбординг step-1/step-2, settings, explore (вага), water-add, workout-add, add-food-log, custom-food, recipe-ingredient та інші знайдені). Для `NumberField` — просто не передавати `placeholder`. Перевір, що поле лишається зрозумілим: є label і suffix (`кг`, `ккал`, `г`).
2. Також прибери приклади-тексти, які імітують значення: e-mail (`you@example.com`), пароль (`••••••••`), код, назви-приклади (`e.g. Oatmeal with banana`, `e.g. Milk` тощо). Ключі i18n, що стали невикористаними (`settings.emailPlaceholder`, `settings.passwordPlaceholder`, `settings.codePlaceholder`, `*.namePlaceholder`, `recipes.notesPlaceholder` тощо) — видали з усіх 11 локалей (key-usage тест).
3. Виняток: поле БЕЗ видимого label (пошук їжі, пошук у списках) — там замість прикладу постав короткий нейтральний підпис-дію («Пошук» / «Search»), НЕ приклад значення; додай `accessibilityLabel`. Для кожного поля без label — перевір, що користувач розуміє, що вводити.
4. Якщо тест покриває плейсхолдери — онови. Додай маленький перевірочний тест/скрипт (jest), що в `src/**/*.tsx` немає `placeholder="<число>"` (regex), щоб це не повернулось.

Після етапу B — ті самі перевірки. Виведи «Checkpoint B» і «Waiting for "C"».

---

## ЕТАП C — Вирівнювання на широких екранах і текст у кнопках

1. На вебі екрани онбордингу (`(onboarding)/step-1…5`), авторизації та стекові екрани (`add-food-log`, `custom-food`, `food-search`, `water-add`, `workout-add`, `recipes`, `recipe-edit`, `recipe-ingredient`, `meal-plan`, `plan-pick-recipe`, `shopping-list`, `reminders`, `settings`) розтягуються на ВСЮ ширину вікна (поля по 1500 px). Зроби компонент `src/components/ui/centered-column.tsx` (`View` з `width: '100%'`, `alignSelf: 'center'`, `maxWidth: MaxContentWidth`) і обгорни ним основний вміст цих екранів (ШАПКУ/футер-кнопки теж вирівняй по цій колонці, щоб кнопка «Далі/Додати» не була на всю ширину вікна). Не змінюй поведінку на вузьких екранах (телефон).
   - ЗАБОРОНЕНО: `alignSelf: 'stretch'` разом з `maxWidth` (це притискає вміст до лівого краю).
2. Тексти у `Button` — по центру і при переносі на 2 рядки: у `ThemedText` усередині Button додай `textAlign: 'center'`. Так само у `Chip`, якщо там є перенос.
3. Знайди усі `ListRow` усередині `Card padded={false}` без `paddingHorizontal` (`grep -rn "<ListRow"`) — текст не має торкатись краю картки. (У `explore.tsx` і `settings.tsx` вже виправлено; перевір решту.)
4. Хаптика/анімації не чіпай.

Після етапу C: усі перевірки + `grep -rn "alignSelf: 'stretch'" src | grep -i maxWidth` порожньо. ROADMAP: додай запис «D7a» (діалог підтвердження, прибрані приклади, центрована колонка, виправлення D6-регресій: PressableScale/SegmentedControl/NumberField/WaterCard/Today/tabs) через `grep -n` + sed/скрипт.

## Звіт (рубрики)
A. Файли змінено/створено/видалено.
B. Де діалог підтвердження і які тексти; що з `useConfirmAction`.
C. Які плейсхолдери прибрано (кількість, список файлів) і які ключі i18n видалено.
D. Які екрани обгорнуто `CenteredColumn`.
E. Числа tsc / lint / jest / expo export.
F. Не перевірено вживу / що варто глянути очима.
