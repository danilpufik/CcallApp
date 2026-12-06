# D6 «Рух» — ПРОДОВЖЕННЯ (3 короткі етапи, не одним махом)

Попередній запуск D6 був перерваний на півдорозі (Claude Code вилетів). Частина роботи вже лежить на диску — **не перероблюй її з нуля і не відкочуй**. Працюй етапами: зроби ТІЛЬКИ етап A → покажи короткий чекпоінт → **зупинись і чекай мого повідомлення** «B», потім «C». Не перескакуй вперед.

## Гігієна контексту (щоб сесія знову не впала)
- НЕ читай `ROADMAP.md` повністю (це ~100 КБ). Для запису в нього використовуй лише `grep -n "D5 —" ROADMAP.md` + точкову вставку скриптом/`sed`, без `cat`/Read усього файлу.
- НЕ читай i18n JSON цілком. Ключі додавай скриптом (`node -e`/`python`), який вставляє рядок у всі 11 файлів `src/i18n/locales/*.json`, і перевіряй `jest src/i18n`.
- Читай лише ті файли, що названі в поточному етапі. Виводи команд обрізай: `| tail -30`, jest — `npx jest --ci 2>&1 | grep -E "^Tests:|^Test Suites:|FAIL"`, lint — `npm run lint 2>&1 | grep -E "error|problems" | head`.
- Smoke-перевірку web роби НЕ через `expo start` (він не завершується): `timeout 120 npx expo export --platform web --output-dir /tmp/web-smoke` (потім `rm -rf /tmp/web-smoke`).
- Якщо відчуваєш, що контекст майже вичерпано — зупинись, напиши, що зроблено і що лишилось, не продовжуй навмання.
- НЕ роби `git commit`/`git push`, не чіпай CI, `.env`, `app.json`, `supabase/`, `theme.ts`, ассети, `animated-icon.tsx`. Нових залежностей більше не додавати (`expo-haptics ~57.0.3` уже встановлено). Нових hex у `src/**/*.tsx` — 0.

## Що вже є на диску (з перерваного запуску; tsc 0, jest 798 / 78 наборів)
`src/constants/motion.ts` (+test), `src/lib/tween.ts` (+test), `src/lib/haptics-preference.ts` (+test), `src/lib/haptics-store.ts`, `src/lib/haptics.ts`, `src/hooks/use-motion.ts`, `src/hooks/use-after-first-paint.ts`, `src/components/ui/{pressable-scale,animated-number}.tsx`, `PressableScale` уже підключений у `Button/Chip/ListRow/Stepper/Checkbox`, `haptic.selection()` — у `Chip/Checkbox/Stepper/SegmentedControl`, `SegmentedControl` має ковзний повзунок, `ProgressTrack` анімує ширину. **Не зроблено:** див. етапи нижче. Перед етапом A один раз перевір `npx tsc --noEmit` (очікую 0) і jest (очікую 798 / 78).

---
## ЕТАП A — виправлення + підключення основ (до 2–3 хв роботи, ~10 файлів)
**A1. Два lint-помилки (стандарт проєкту: lint 0 помилок) — правило `react-hooks/set-state-in-effect` (React Compiler):**
- `hooks/use-after-first-paint.ts`: `setReady(true)` синхронно в ефекті заборонено. Зроби через колбек: `useEffect(() => { const id = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(id); }, [])`. Семантика та сама («false на першому проході, true після»).
- `components/ui/animated-number.tsx` (рядок ~60): гілка `totalMs <= 0` викликає `setDisplayed(to)` синхронно в ефекті. Прибери цю гілку: при `reduceMotion` рендери показують `value` напряму (`const shown = reduceMotion ? value : displayed`), а в ефекті для reduce лише оновлюй `currentRef.current = value` і `return`. Поведінка при нормальному русі — без змін (rAF-твін, `tweenValue`, ніколи не анімується на першому монтуванні).

**A2. Баг `PressableScale`:** зараз `Animated.View` обгортає лише `children`, а фон/рамка/розмір кнопки живуть у `style` самого `Pressable` — тож «стискається» тільки текст усередині нерухомої кнопки (ефект майже невидимий). Виправ: зроби `const AnimatedPressable = Animated.createAnimatedComponent(Pressable)` і віддай масштаб самому тілу кнопки: `style={(state) => [typeof style === 'function' ? style(state) : style, animatedStyle]}`, `children` передавай як є (функція чи вузол — без обгортки). API `PressableScale` (усі пропси `Pressable`, включно з функціями `style`/`children`) НЕ міняти; disabled / reduce motion — без scale. Переконайся, що `Button` (`fullWidth`, `flex: 1` у рядах), `Chip` (`flex: 1` у списку покупок), `ListRow`, `Stepper` виглядають як раніше (лише тепер стискається все тіло).

**A3. Завантаження налаштування хаптики:** `lib/haptics-store.ts` очікує виклику `loadHapticsPreference()` на старті (коментар посилається на `_layout.tsx`, але там його немає). Підключи поруч із наявним завантаженням локальних налаштувань (`loadActivitySettings` та подібні) в `src/app/_layout.tsx` — той самий патерн, без інших змін у файлі.

**A4. Хаптика (лише тут + те, що вже є):**
- `hooks/use-confirm-action.ts`: `haptic.warning()` у момент `setArmed(true)` (публічний API хука — без змін).
- `components/ui/toggle.tsx`: `haptic.selection()` перед викликом `onValueChange`.
- `components/onboarding/option-list.tsx` і `components/form/language-picker.tsx`: `haptic.selection()` при виборі.
- `haptic.success()` у точках успішного збереження (в момент оптимістичного прийняття, не чекаючи сервера): `add-food-log.tsx` (збереження запису), `(tabs)/explore.tsx` (додано вагу), `water-add.tsx` (додано воду), `workout-add.tsx` (`handleSave`), `settings.tsx` (`handleSavePlan`, `handleSaveWaterGoal`), `components/auth/link-account-form.tsx` (після успішного `refreshProfile`). Знайди відповідні обробники `grep -n "mutate\|handleSave" <файл>`; НЕ змінюй порядок викликів `router.back()`/`mutate` (правило «ніколи не двічі `router.back()`»).
- Звичайні `Button` і навігація — без хаптики.

**A5. Налаштування «Вібровідгук»:** у `settings.tsx`, картка «Вигляд» (під рядком мови): рядок «підпис ліворуч (`flex: 1`, без `numberOfLines`) — `Toggle` праворуч» з `useHapticsEnabled()`/`setHapticsEnabled`, `accessibilityLabel` = підпис. На web (`Platform.OS === 'web'`) рядок НЕ показувати. Новий ключ `settings.hapticsLabel` («Вібровідгук») у всіх 11 мовах (скриптом; кирилиця тільки в `uk.json`).

**A6. 3 мутаційні перевірки на вже готових модулях** (зламав → тест упав → повернув): (1) `staggerDelay` — прибрати кап `STAGGER_MAX_ITEMS`; (2) `tweenValue` — при `t >= 1` повертати не точно `to`; (3) `resolveDuration` — не обнуляти при `reduceMotion`.

**Чекпоінт A (коротко, ≤15 рядків):** змінені файли; `tsc` (0), `lint` (**0 помилок**, лишаються 2 старі warning'и в `i18n/index.ts`), jest (кількість тестів/наборів); результат 3 мутацій; чи виглядає `PressableScale` тепер правильно (1–2 речення). Потім зупинись.

---
## ЕТАП B — числа та графіки (дам команду «B»)
Прочитай лише: `components/ui/animated-number.tsx`, `lib/chart-geometry.ts`, `components/progress/{weight-chart,calories-bar-chart,macro-trend-chart,weight-hero-card}.tsx`, `components/plan/plan-summary.tsx`, `src/app/(tabs)/index.tsx` (лише блок hero-картки).
- **`AnimatedNumber`** підключити (докручується лише при ЗМІНІ значення): hero-калорії на «Сьогодні» (`format={(n) => formatNumber(n, i18n.language)}`), поточна вага в `WeightHeroCard` (`formatDecimal`), калорії в `PlanSummary` (`formatNumber`). Більше ніде.
- **Графіки** — при першому показі та при зміні набору даних: стовпчики ростуть від базової лінії (`Duration.chart`, ease-out, невеликий stagger через `staggerDelay`), лінія «малюється» зліва направо (`strokeDasharray`/`strokeDashoffset` за довжиною ламаної), остання точка й пунктир цілі з'являються після (`opacity`). Через `Animated.createAnimatedComponent` для `Rect`/`Polyline` + `useAnimatedProps`. Нова чиста `polylineLength(points)` у `lib/chart-geometry.ts` + тести (2 точки, горизонталь/діагональ, 1 точка/порожньо → 0). Геометрію/дані/`accessibilityLabel` НЕ міняти. reduce motion → одразу статично. Якщо анімація SVG через `animatedProps` не збирається/нестабільна на web — деградуй на web до `opacity`-появи і напиши про це.
- Smoke: `timeout 120 npx expo export --platform web --output-dir /tmp/web-smoke` (бандлер збирається).
**Чекпоінт B** (≤10 рядків): файли, tsc/lint/jest, що з SVG на web. Зупинись.

---
## ЕТАП C — появи/зникнення + документація (дам команду «C»)
Загальне правило: **при першому показі екрана анімацій на кожному рядку немає (жодного stagger-шторму); `entering`/`exiting`/`layout` — тільки для елементів, що з'явились/зникли/переїхали ПІСЛЯ першого малювання**, через `useAfterFirstPaint()` (`entering={ready ? FadeInDown.duration(Duration.base).reduceMotion(ReduceMotion.System) : undefined}`; `exiting` — `FadeOut.duration(Duration.fast)`; зсув сусідів — `LinearTransition.duration(Duration.base)` на контейнері). Місця (і лише вони):
1. `(tabs)/index.tsx`: нові/видалені рядки їжі в секціях.
2. `shopping-list.tsx`: відмічений пункт «переїжджає» вниз (`LinearTransition`).
3. `meal-plan.tsx`: розгортання панелі запису та порожнього дня (`FadeIn`/`FadeOut` вмісту + `LinearTransition` контейнера).
4. `settings.tsx` і `(auth)/index.tsx`: розкриття списку мов; повідомлення «Збережено», armed-підказки двотапу (вийти/видалити), «Скопійовано» (покупки), помилки — `FadeIn`/`FadeOut` (`Duration.fast`).
5. `recipe-edit.tsx`: додані/видалені інгредієнти.
Не анімуй довгі віртуалізовані списки (> ~50 рядків). Усе з `.reduceMotion(ReduceMotion.System)`.
**Документація:** додай запис «D6 — Рух» у `ROADMAP.md` у стилі D1–D5 — через `grep -n`/точкову вставку після запису D5 (файл НЕ читати повністю): таблиця токенів руху, перелік місць із хаптикою, чесний список «не клікано вживу», актуальна кількість тестів; познач, що план редизайну D1–D6 виконано і лишився брендинг п. 14.
**Фінальні перевірки:** tsc / lint (0 помилок) / jest, хардкод-hex у `src/**/*.tsx` = 0, `package.json` змінений лише рядком `expo-haptics`, smoke `expo export`.
**Звіт A–H:** A. файли. B. залежності (лише `expo-haptics`). C. tsc/lint/jest. D. мутації (з етапу A). E. рішення й відхилення (як зроблено «після першого малювання»; SVG на web; що з `PressableScale`). F. НЕ перевірено (вживу не клікано; реальний reduce motion; хаптика на телефоні; слабкі Android; світла/темна). G. відкладено (брендинг п. 14). H. що мені глянути вручну: додати їжу → рядок з'являється, hero-число докручується, смуга заповнюється; відмітити покупку; розгорнути день/запис у плані; Прогрес — три вкладки й зміна періоду (графіки «малюються»); налаштування — «Збережено», двотап вийти, список мов, перемикач «Вібровідгук»; ОС «Зменшити рух» → усе миттєво; натискання кнопок (стискається все тіло кнопки); хаптика не надто «вібрує».
