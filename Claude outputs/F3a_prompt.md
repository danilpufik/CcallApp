# P5/F3a — Журнал тренувань і спалені калорії (F3, крок 1: тренування без EAS → EAS → кроки)

Контекст: CcallApp (Expo SDK 57, RN 0.86, Expo Router, i18n 11 мов, TanStack Query + офлайн-черга мутацій, Supabase). Прочитай `ROADMAP.md` (пп. F1a «Вода» — найближчий аналог, F1d «Нагадування» — локальні налаштування, F2a–F2c; п. 20 «F3»), `CLAUDE.md`/`AGENTS.md`. Зараз 548 тестів / 52 набори, tsc 0, lint 0 помилок (2 старі warning'и в `i18n/index.ts` — норма) — не зламати.

Бери патерни ДОСЛІВНО з води: `src/features/water-log/{use-water-logs,water-log-mutations}.ts` + `water-log-mutations.test.ts` + `src/features/sync/water-queue.integration.test.ts` + міграція води (`supabase/migrations/20261009100000_create_water_logs.sql`) + `src/components/today/water-card.tsx`. Для локальних налаштувань — `src/features/reminders/reminder-store.ts` / `reminder-settings.ts` та очищення в `auth-context.tsx` на `SIGNED_OUT`. Прочитай їх ПЕРЕД початком.

## Жорсткі обмеження
- НЕ роби `git commit` / `git push`, не чіпай CI (`.github`), не читай і не друкуй `.env`.
- Міграцію ТІЛЬКИ напиши файлом у `supabase/migrations/`. НЕ застосовуй (`db push`, SQL Editor) — це роблю я після рев'ю SQL.
- Нових npm-залежностей і нативних модулів НЕ додавати: усе має працювати в Expo Go. Кроки, HealthKit, Health Connect, EAS — це ПІЗНІШІ кроки F3, зараз не чіпати.
- Усі нові тексти — у `uk.json` + усі 11 мов (паритет ключів/плейсхолдерів і «кирилиця лише в uk.json» тестуються; переклади перевір по змісту, назви активностей — природні для кожної мови). Лічильників із числівником («N тренувань») НЕ робити — в F2a вийшло «1 інгредієнтів»: використовуй безчислівникові формулювання, одиниці, що не відмінюються («хв», «ккал»), або «Тренувань: 3».
- Не виходь за межі F3a (див. G): без кроків, без GPS/таймера тренування, без редагування збереженого запису (лише додати/видалити), без графіків прогресу активності, без змін у розрахунку цілі калорій у профілі/онбордингу.

## Рішення користувача
- Запис тренування = **тип активності + тривалість** (хвилини). Калорії оцінюються автоматично; користувач може вручну виправити.
- Спалені калорії **за замовчуванням НЕ впливають на денний ліміт**: на екрані «Сьогодні» показуються окремим рядком «Спалено». Перемикач у налаштуваннях «Додавати спалені калорії до ліміту» (вимкнено за замовчуванням) + вибір частки: 50% або 100%. Лише коли перемикач увімкнено, ціль у прогрес-барі калорій на «Сьогодні» = `daily_calorie_target + спалено × частка`.

## Формула калорій (чиста функція, `src/lib/` або `src/features/workouts/`)
- Орієнтовна оцінка за MET: `kcal = (MET − 1) × вага_кг × години` (саме **MET − 1** — «чисте» витрачання понад спокій: базовий обмін і так входить у ціль калорій з профілю, тож повний MET давав би подвійний облік). Результат — ціле число (`Math.round`, одне округлення наприкінці), мінімум 0.
- Вага — остання відома: останній запис `weight_logs` (з кешу, як це робить решта застосунку; не вигадуй новий запит, якщо вже є хук) → інакше `profile.weight_kg`. Використана вага зберігається знімком у записі тренування (`weight_kg_used`), щоб історія не «пливла» при зміні ваги.
- У UI скрізь підпис, що це **орієнтовна оцінка**.

## Довідник активностей `src/features/workouts/activities.ts` (чистий; з тестами)
Масив `{ key, met }` (значення — наближені з Compendium of Physical Activities 2011; зазнач це в коментарі): `walking` 3.5, `brisk_walking` 4.5, `running` 9.0, `cycling` 7.0, `strength` 5.0, `swimming` 6.0, `yoga` 2.5, `hiit` 8.0, `dancing` 5.0, `football` 7.0, `basketball` 6.5, `hiking` 6.0, `jump_rope` 11.0, `stretching` 2.3, `other` 4.0. `getActivity(key)` повертає запис або `undefined`; невідомий ключ у даних з БД не падає (рядок показується з сирим ключем/«Інше», MET береться з `other`). Назви — через `workouts.activity.<key>` у 11 локалях.

## Модель даних — міграція `supabase/migrations/20261030100000_create_workout_logs.sql`
Таблиця `public.workout_logs`:
- `id uuid primary key default gen_random_uuid()` (клієнтський UUID), `user_id uuid not null references auth.users(id) on delete cascade`, `date date not null`, `activity_key text not null` + CHECK `char_length(activity_key) between 1 and 40` (НЕ enum-CHECK: список типів розширюватиметься без міграцій), `duration_min integer not null` CHECK `between 1 and 1440`, `calories_burned integer not null` CHECK `between 0 and 10000`, `weight_kg_used numeric(5,1)` NULL-able CHECK (`is null or (weight_kg_used > 0 and weight_kg_used < 700)`), `created_at timestamptz not null default now()`.
- Індекс `(user_id, date)`.
- RLS увімкнено; політики select / insert / delete для `auth.uid() = user_id` (insert `with check`). UPDATE-політику НЕ додавати (запис не редагується) — це свідомо; зазнач у звіті.
- Стиль/гранти — як у water_logs. Каскадне видалення акаунта працює через `on delete cascade`.

## Клієнтська логіка `src/features/workouts/`
- `workout-calories.ts`: `estimateCalories({ met, weightKg, durationMin })` за формулою вище; `isValidDuration` (ціле 1–1440), `isValidCalories` (ціле 0–10000).
- `workout-types.ts`: тип `WorkoutLog` + суворий `parseWorkoutRow` (відкидає рядки з невалідними date/duration/calories; `numeric` з PostgREST може прийти рядком — `Number()` + перевірка; `weight_kg_used` може бути null).
- `workout-mutations.ts` (за зразком води): `workout-add` / `workout-delete`, self-contained variables (`userId`, `date`, клієнтський UUID, `activityKey`, `durationMin`, `caloriesBurned`, `weightKgUsed`), `scope.id = workouts:<userId>:<date>`, оптимістичне оновлення, `isOnlyPendingMutationForScope` в `onSettled`, 23505 на insert = успіх, відхилення сервера → `REJECTION_NOTICE_KEYS` + `sync.rejectedWorkout` (11 мов). Реєстрація в `query-client.ts`.
- `use-workout-logs.ts`: запит за дату, ключ `['workout-logs', userId, date]`; префікс `'workout-logs'` додати до `shouldPersistQuery`/`query-persistence` (+ тест). Загальна сума `totalBurned(logs)`.
- Налаштування (локальні, AsyncStorage, за зразком `reminder-store.ts`): ключ `activity-settings-v1`, `{ addBurnedToLimit: boolean; limitShare: 0.5 | 1 }`, за замовчуванням `{ false, 0.5 }`; суворий парсинг (сміття → дефолти); очищення на `SIGNED_OUT` у `auth-context.tsx`. Чиста функція `effectiveCalorieTarget(target, burned, settings)`: якщо вимкнено → `target`; інакше `target + Math.round(burned × share)`. Хук для екранів, який не «блимає» дефолтом до завантаження (спершу вважати «вимкнено», це безпечний дефолт).

## Екрани
1. **Картка «Активність»** `src/components/today/workout-card.tsx` на екрані «Сьогодні» (`(tabs)/index.tsx`) під карткою води, для `selectedDate`: заголовок «Активність», підсумок «Спалено: N ккал» (якщо є записи) і список записів «Біг · 30 хв · 280 ккал» з кнопкою видалення (двотапове підтвердження через `useConfirmAction` — на web `Alert.alert` не працює!). Кнопка «+ Додати тренування». Порожній стан: підказка + кнопка. Підпис «орієнтовно» поруч із сумою. Офлайн працює з кешу.
2. **Прогрес-бар калорій** на «Сьогодні»: `target` = `effectiveCalorieTarget(...)`. Коли додавання увімкнено і спалено > 0 — під баром невеликий підпис «Ліміт: 2000 + 140 ккал (50% від спаленого)» (через плейсхолдери, без відмінюваних слів). Інші бари не чіпати.
3. **`src/app/workout-add.tsx`** (маршрут у `_layout.tsx`, `presentation: 'modal'`), params: `date` (валідувати як у `plan-pick-recipe.tsx`/`isValidPlanDate`; невалідна → сьогодні). Вибір активності (список із довідника, обрана підсвічена не лише кольором), тривалість (`NumberField`, хвилини; швидкі кнопки 15/30/45/60), живий розрахунок «≈ 280 ккал (орієнтовно)» з використаної ваги, кнопка «Змінити калорії вручну» → поле калорій (ручне значення має пріоритет; валідація `isValidCalories`). Кнопка «Зберегти» неактивна при невалідних даних → мутація → `router.back()` ОДИН раз (БЕЗ `onSuccess: () => router.back()` разом із прямим `back()` — це був реальний баг у F2b: подвійний `back()` закривав ще й екран під ним).
4. **`settings.tsx`**: нова секція «Активність»: перемикач «Додавати спалені калорії до ліміту» (вимкнено), під ним сегмент «50% / 100%» (видимий/активний лише коли перемикач увімкнено), пояснення дрібним текстом («Ваша ціль вже враховує звичну активність; додавайте спалене обережно»). Використай наявні компоненти (`SegmentedControl`, перемикач як у reminders/settings — не вигадуй новий).

## Тести (обов'язково)
- Юніт: `workout-calories` (ручний розрахунок: 70 кг, біг MET 9.0, 30 хв → (9−1)×70×0.5 = 280; 0 хв/невалідні входи; округлення один раз; MET ≤ 1 → 0, не від'ємне), `activities` (унікальні ключі, MET > 1, невідомий ключ), `workout-types` (валідні/невалідні/numeric-рядок/null weight), `effectiveCalorieTarget` (вимкнено; 50%; 100%; burned = 0), сховище налаштувань (дефолти, сміття, load/save/clear, ізоляція — мок AsyncStorage як у reminder-тестах).
- `workout-mutations.test.ts` + інтеграційний `src/features/sync/workout-queue.integration.test.ts` за зразком `water-queue.integration.test.ts` (QueryClient з `gcTime: Infinity`): (a) офлайн-додавання → кеш одразу, сервер після відновлення рівно раз; (b) видалення; (c) відхилення → повідомлення; (d) 23505 = успіх; (e) порядок додавання/видалення в одному scope.
- Паритет локалей і `key-usage` зелені (нові ключі `workouts.*`, `sync.rejectedWorkout`, налаштування).
- 3 «мутаційні» перевірки (зламав → тест упав → повернув): (1) `MET − 1` → `MET` у формулі, (2) `effectiveCalorieTarget` ігнорує частку (завжди 100%) або додається при вимкненому перемикачі, (3) округлення/мінімум 0.
- Покажи фінальні `tsc` / `lint` / `jest --ci` (кількість тестів і наборів; Jest завершується сам). Після нового маршруту один раз `npx expo start --web`, щоб оновились типи Expo Router; якщо `tsc` скаржиться на `router.push` — зроби це й перевір ще раз.
- Онови `ROADMAP.md` записом F3a у стилі F2a–F2c («виконано в коді; міграцію ще НЕ застосовано; очікує ручного тесту»), актуальна кількість тестів; у п. 20 познач, що тренування зроблені, кроки/EAS лишаються.

## Звіт у кінці (А–H)
A. Зміни по файлах (+ повний текст SQL міграції). B. Нові залежності (має бути «жодних»). C. tsc / lint / jest. D. Мутаційні перевірки. E. Рішення й відхилення від ТЗ (зокрема: чому MET−1, звідки вага, чому без UPDATE-політики). F. Що НЕ перевірено (міграція не застосована; на пристрої не тестувалось). G. Відкладено (кроки/HealthKit/Health Connect, EAS, редагування запису, таймер/GPS, графік активності в «Прогресі», імпорт із Apple Health, активність у Цілі профілю). H. Що я маю протестувати вручну.
