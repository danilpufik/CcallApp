/**
 * Built-in, offline catalogue of ~90 everyday Ukrainian dishes and staples
 * (values per 100 g of the dish AS EATEN — cooked/prepared).
 *
 * IMPORTANT: these are APPROXIMATE typical values compiled from commonly
 * published composition tables; real homemade dishes vary a lot (fat in the
 * pan, recipe, brand). The UI labels them as approximate — never present them
 * as exact. A user can always edit the numbers before logging.
 *
 * Kept as plain data (no logic) so it can be unit-tested for sanity: unique
 * ids, positive numbers, and energy roughly consistent with the macros
 * (Atwater 4/9/4) — see local-foods.test.ts.
 */

export type LocalFoodCategory =
  | 'bakery'
  | 'dairy'
  | 'dishes'
  | 'drinks'
  | 'eggs'
  | 'fish'
  | 'grains'
  | 'meat'
  | 'salads'
  | 'sides'
  | 'soups'
  | 'sweets';

export interface LocalFood {
  id: string;
  /** Ukrainian display name. */
  nameUk: string;
  /** English display name — used for every non-Ukrainian UI language. */
  nameEn: string;
  /** Extra search words: transliterations, synonyms, the generic word
   * ("борщ", "varenyky"), lower-case. */
  aliases: readonly string[];
  caloriesPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  /** A typical portion in grams, used to prefill the quantity. */
  defaultPortionG: number;
  category: LocalFoodCategory;
}

export const LOCAL_FOODS: readonly LocalFood[] = [
  { id: 'borscht-meat', nameUk: 'Борщ український з м’ясом', nameEn: 'Ukrainian borscht with meat', aliases: ['борщ', 'borsch', 'borscht'], caloriesPer100g: 49, proteinPer100g: 2.5, fatPer100g: 2.6, carbsPer100g: 4.2, defaultPortionG: 300, category: 'soups' },
  { id: 'borscht-lean', nameUk: 'Борщ пісний', nameEn: 'Lean borscht (no meat)', aliases: ['борщ', 'borsch'], caloriesPer100g: 35, proteinPer100g: 1.1, fatPer100g: 1.4, carbsPer100g: 4.6, defaultPortionG: 300, category: 'soups' },
  { id: 'green-borscht', nameUk: 'Зелений борщ зі щавлем', nameEn: 'Green sorrel borscht', aliases: ['борщ', 'щавель', 'sorrel'], caloriesPer100g: 45, proteinPer100g: 2.2, fatPer100g: 2.4, carbsPer100g: 3.8, defaultPortionG: 300, category: 'soups' },
  { id: 'shchi', nameUk: 'Щі зі свіжої капусти', nameEn: 'Cabbage soup (shchi)', aliases: ['капустяний суп', 'shchi'], caloriesPer100g: 33, proteinPer100g: 1.7, fatPer100g: 1.9, carbsPer100g: 2.4, defaultPortionG: 300, category: 'soups' },
  { id: 'chicken-noodle-soup', nameUk: 'Курячий суп з локшиною', nameEn: 'Chicken noodle soup', aliases: ['суп', 'локшина', 'вермішель'], caloriesPer100g: 36, proteinPer100g: 2.5, fatPer100g: 1.4, carbsPer100g: 3.5, defaultPortionG: 300, category: 'soups' },
  { id: 'pea-soup', nameUk: 'Гороховий суп', nameEn: 'Pea soup', aliases: ['суп', 'горох'], caloriesPer100g: 66, proteinPer100g: 4.4, fatPer100g: 2.0, carbsPer100g: 8.9, defaultPortionG: 300, category: 'soups' },
  { id: 'rassolnik', nameUk: 'Розсольник', nameEn: 'Rassolnik (pickle soup)', aliases: ['суп'], caloriesPer100g: 45, proteinPer100g: 1.8, fatPer100g: 2.3, carbsPer100g: 4.2, defaultPortionG: 300, category: 'soups' },
  { id: 'solyanka', nameUk: 'Солянка м’ясна', nameEn: 'Meat solyanka', aliases: ['суп'], caloriesPer100g: 69, proteinPer100g: 5.0, fatPer100g: 4.3, carbsPer100g: 2.5, defaultPortionG: 300, category: 'soups' },
  { id: 'kharcho', nameUk: 'Харчо', nameEn: 'Kharcho soup', aliases: ['суп'], caloriesPer100g: 77, proteinPer100g: 3.8, fatPer100g: 4.4, carbsPer100g: 5.9, defaultPortionG: 300, category: 'soups' },
  { id: 'mushroom-cream-soup', nameUk: 'Крем-суп грибний', nameEn: 'Cream of mushroom soup', aliases: ['суп', 'гриби'], caloriesPer100g: 62, proteinPer100g: 1.8, fatPer100g: 4.2, carbsPer100g: 4.5, defaultPortionG: 300, category: 'soups' },
  { id: 'buckwheat-water', nameUk: 'Гречана каша на воді', nameEn: 'Buckwheat porridge (water)', aliases: ['гречка', 'buckwheat'], caloriesPer100g: 90, proteinPer100g: 3.4, fatPer100g: 0.6, carbsPer100g: 17.0, defaultPortionG: 200, category: 'grains' },
  { id: 'buckwheat-butter', nameUk: 'Гречана каша з маслом', nameEn: 'Buckwheat porridge with butter', aliases: ['гречка'], caloriesPer100g: 110, proteinPer100g: 3.5, fatPer100g: 3.0, carbsPer100g: 17.0, defaultPortionG: 200, category: 'grains' },
  { id: 'oatmeal-water', nameUk: 'Вівсяна каша на воді', nameEn: 'Oatmeal porridge (water)', aliases: ['вівсянка', 'oatmeal', 'porridge'], caloriesPer100g: 88, proteinPer100g: 3.0, fatPer100g: 1.7, carbsPer100g: 15.0, defaultPortionG: 250, category: 'grains' },
  { id: 'oatmeal-milk', nameUk: 'Вівсяна каша на молоці', nameEn: 'Oatmeal porridge (milk)', aliases: ['вівсянка', 'oatmeal'], caloriesPer100g: 102, proteinPer100g: 3.2, fatPer100g: 4.1, carbsPer100g: 14.2, defaultPortionG: 250, category: 'grains' },
  { id: 'millet-water', nameUk: 'Пшоняна каша на воді', nameEn: 'Millet porridge (water)', aliases: ['пшоно', 'пшінка', 'millet'], caloriesPer100g: 90, proteinPer100g: 3.0, fatPer100g: 0.7, carbsPer100g: 17.0, defaultPortionG: 200, category: 'grains' },
  { id: 'rice-boiled', nameUk: 'Рис відварний', nameEn: 'Boiled white rice', aliases: ['рис', 'rice'], caloriesPer100g: 116, proteinPer100g: 2.2, fatPer100g: 0.5, carbsPer100g: 25.0, defaultPortionG: 180, category: 'grains' },
  { id: 'semolina-milk', nameUk: 'Манна каша на молоці', nameEn: 'Semolina porridge (milk)', aliases: ['манка', 'semolina'], caloriesPer100g: 98, proteinPer100g: 3.0, fatPer100g: 3.2, carbsPer100g: 15.3, defaultPortionG: 250, category: 'grains' },
  { id: 'pearl-barley', nameUk: 'Перлова каша', nameEn: 'Pearl barley porridge', aliases: ['перловка', 'barley'], caloriesPer100g: 109, proteinPer100g: 3.1, fatPer100g: 0.4, carbsPer100g: 22.0, defaultPortionG: 200, category: 'grains' },
  { id: 'pasta-boiled', nameUk: 'Макарони відварені', nameEn: 'Boiled pasta', aliases: ['паста', 'спагеті', 'pasta'], caloriesPer100g: 130, proteinPer100g: 4.5, fatPer100g: 0.9, carbsPer100g: 26.0, defaultPortionG: 200, category: 'grains' },
  { id: 'potato-boiled', nameUk: 'Картопля варена', nameEn: 'Boiled potatoes', aliases: ['картопля', 'potato'], caloriesPer100g: 82, proteinPer100g: 2.0, fatPer100g: 0.4, carbsPer100g: 16.7, defaultPortionG: 200, category: 'sides' },
  { id: 'mashed-potato', nameUk: 'Картопляне пюре', nameEn: 'Mashed potatoes', aliases: ['пюре', 'potato'], caloriesPer100g: 106, proteinPer100g: 2.1, fatPer100g: 3.7, carbsPer100g: 16.0, defaultPortionG: 200, category: 'sides' },
  { id: 'potato-fried', nameUk: 'Картопля смажена', nameEn: 'Fried potatoes', aliases: ['картопля', 'potato', 'fries'], caloriesPer100g: 192, proteinPer100g: 2.8, fatPer100g: 9.5, carbsPer100g: 22.0, defaultPortionG: 200, category: 'sides' },
  { id: 'draniki', nameUk: 'Деруни', nameEn: 'Potato pancakes (deruny)', aliases: ['драники', 'картопляники', 'draniki'], caloriesPer100g: 215, proteinPer100g: 4.0, fatPer100g: 11.0, carbsPer100g: 23.0, defaultPortionG: 150, category: 'dishes' },
  { id: 'varenyky-potato', nameUk: 'Вареники з картоплею', nameEn: 'Potato varenyky', aliases: ['вареники', 'pierogi', 'varenyky'], caloriesPer100g: 160, proteinPer100g: 4.5, fatPer100g: 3.8, carbsPer100g: 27.0, defaultPortionG: 200, category: 'dishes' },
  { id: 'varenyky-cheese', nameUk: 'Вареники з сиром', nameEn: 'Cottage cheese varenyky', aliases: ['вареники', 'pierogi', 'varenyky'], caloriesPer100g: 185, proteinPer100g: 8.5, fatPer100g: 4.5, carbsPer100g: 28.0, defaultPortionG: 200, category: 'dishes' },
  { id: 'varenyky-cherry', nameUk: 'Вареники з вишнею', nameEn: 'Cherry varenyky', aliases: ['вареники', 'pierogi', 'varenyky'], caloriesPer100g: 155, proteinPer100g: 3.6, fatPer100g: 1.8, carbsPer100g: 31.0, defaultPortionG: 200, category: 'dishes' },
  { id: 'pelmeni', nameUk: 'Пельмені варені', nameEn: 'Boiled pelmeni', aliases: ['пельмені', 'pelmeni', 'dumplings'], caloriesPer100g: 240, proteinPer100g: 11.0, fatPer100g: 12.5, carbsPer100g: 21.0, defaultPortionG: 200, category: 'dishes' },
  { id: 'holubtsi', nameUk: 'Голубці з м’ясом і рисом', nameEn: 'Stuffed cabbage rolls (holubtsi)', aliases: ['голубці', 'cabbage rolls', 'holubtsi'], caloriesPer100g: 105, proteinPer100g: 6.0, fatPer100g: 5.3, carbsPer100g: 9.0, defaultPortionG: 250, category: 'dishes' },
  { id: 'crepes', nameUk: 'Млинці', nameEn: 'Crepes (nalysnyky)', aliases: ['налисники', 'блини', 'crepes', 'pancakes'], caloriesPer100g: 200, proteinPer100g: 6.1, fatPer100g: 6.8, carbsPer100g: 28.0, defaultPortionG: 100, category: 'dishes' },
  { id: 'syrniki', nameUk: 'Сирники', nameEn: 'Cottage cheese pancakes (syrniki)', aliases: ['сирники', 'syrniki'], caloriesPer100g: 220, proteinPer100g: 16.0, fatPer100g: 10.5, carbsPer100g: 15.0, defaultPortionG: 120, category: 'dishes' },
  { id: 'cheese-casserole', nameUk: 'Сирна запіканка', nameEn: 'Cottage cheese casserole', aliases: ['запіканка', 'casserole'], caloriesPer100g: 175, proteinPer100g: 15.0, fatPer100g: 7.0, carbsPer100g: 12.0, defaultPortionG: 150, category: 'dishes' },
  { id: 'cutlet-pork-beef', nameUk: 'Котлета м’ясна смажена', nameEn: 'Fried meat cutlet', aliases: ['котлета', 'cutlet'], caloriesPer100g: 235, proteinPer100g: 14.0, fatPer100g: 15.0, carbsPer100g: 10.0, defaultPortionG: 100, category: 'meat' },
  { id: 'cutlet-chicken-steamed', nameUk: 'Котлета куряча парова', nameEn: 'Steamed chicken cutlet', aliases: ['котлета', 'cutlet'], caloriesPer100g: 150, proteinPer100g: 16.0, fatPer100g: 6.5, carbsPer100g: 6.5, defaultPortionG: 100, category: 'meat' },
  { id: 'chicken-breast-boiled', nameUk: 'Куряче філе відварне', nameEn: 'Boiled chicken breast', aliases: ['курка', 'грудка', 'chicken'], caloriesPer100g: 150, proteinPer100g: 29.5, fatPer100g: 3.5, carbsPer100g: 0.0, defaultPortionG: 150, category: 'meat' },
  { id: 'chicken-breast-fried', nameUk: 'Куряче філе смажене', nameEn: 'Pan-fried chicken breast', aliases: ['курка', 'грудка', 'chicken'], caloriesPer100g: 185, proteinPer100g: 29.0, fatPer100g: 7.0, carbsPer100g: 0.0, defaultPortionG: 150, category: 'meat' },
  { id: 'chicken-thigh-baked', nameUk: 'Куряче стегно запечене', nameEn: 'Baked chicken thigh', aliases: ['курка', 'стегно', 'chicken'], caloriesPer100g: 215, proteinPer100g: 20.0, fatPer100g: 15.0, carbsPer100g: 0.0, defaultPortionG: 150, category: 'meat' },
  { id: 'chicken-grilled', nameUk: 'Курка гриль', nameEn: 'Grilled chicken', aliases: ['курка', 'гриль', 'chicken'], caloriesPer100g: 210, proteinPer100g: 24.0, fatPer100g: 12.0, carbsPer100g: 0.0, defaultPortionG: 150, category: 'meat' },
  { id: 'pork-baked', nameUk: 'Свинина запечена', nameEn: 'Roast pork', aliases: ['свинина', 'pork'], caloriesPer100g: 250, proteinPer100g: 22.0, fatPer100g: 17.5, carbsPer100g: 0.0, defaultPortionG: 120, category: 'meat' },
  { id: 'pork-chop-fried', nameUk: 'Свиняча відбивна смажена', nameEn: 'Fried pork chop', aliases: ['відбивна', 'pork chop'], caloriesPer100g: 280, proteinPer100g: 24.0, fatPer100g: 20.0, carbsPer100g: 3.0, defaultPortionG: 120, category: 'meat' },
  { id: 'beef-boiled', nameUk: 'Яловичина відварна', nameEn: 'Boiled beef', aliases: ['яловичина', 'beef'], caloriesPer100g: 245, proteinPer100g: 26.0, fatPer100g: 16.0, carbsPer100g: 0.0, defaultPortionG: 120, category: 'meat' },
  { id: 'shashlik-pork', nameUk: 'Шашлик зі свинини', nameEn: 'Pork shashlik (kebab)', aliases: ['шашлик', 'kebab'], caloriesPer100g: 290, proteinPer100g: 23.0, fatPer100g: 22.0, carbsPer100g: 0.5, defaultPortionG: 150, category: 'meat' },
  { id: 'chicken-liver-fried', nameUk: 'Курина печінка смажена', nameEn: 'Fried chicken liver', aliases: ['печінка', 'liver'], caloriesPer100g: 175, proteinPer100g: 24.0, fatPer100g: 8.0, carbsPer100g: 1.5, defaultPortionG: 100, category: 'meat' },
  { id: 'salo', nameUk: 'Сало', nameEn: 'Salo (cured pork fat)', aliases: ['сало', 'lard'], caloriesPer100g: 800, proteinPer100g: 2.4, fatPer100g: 89.0, carbsPer100g: 0.0, defaultPortionG: 30, category: 'meat' },
  { id: 'boiled-sausage', nameUk: 'Ковбаса варена (лікарська)', nameEn: 'Boiled sausage (doctor’s)', aliases: ['ковбаса', 'sausage'], caloriesPer100g: 257, proteinPer100g: 12.8, fatPer100g: 22.2, carbsPer100g: 1.5, defaultPortionG: 50, category: 'meat' },
  { id: 'sausages-milk', nameUk: 'Сосиски молочні', nameEn: 'Milk sausages', aliases: ['сосиски', 'sausages'], caloriesPer100g: 260, proteinPer100g: 11.0, fatPer100g: 23.0, carbsPer100g: 1.5, defaultPortionG: 100, category: 'meat' },
  { id: 'smoked-sausage', nameUk: 'Ковбаса напівкопчена', nameEn: 'Semi-smoked sausage', aliases: ['ковбаса', 'sausage'], caloriesPer100g: 400, proteinPer100g: 16.0, fatPer100g: 36.0, carbsPer100g: 0.0, defaultPortionG: 40, category: 'meat' },
  { id: 'kholodets', nameUk: 'Холодець', nameEn: 'Kholodets (meat aspic)', aliases: ['холодець', 'студень', 'aspic'], caloriesPer100g: 190, proteinPer100g: 16.0, fatPer100g: 13.5, carbsPer100g: 0.5, defaultPortionG: 150, category: 'meat' },
  { id: 'egg-boiled', nameUk: 'Яйце варене', nameEn: 'Boiled egg', aliases: ['яйце', 'egg'], caloriesPer100g: 157, proteinPer100g: 12.7, fatPer100g: 11.5, carbsPer100g: 0.7, defaultPortionG: 55, category: 'eggs' },
  { id: 'omelette', nameUk: 'Омлет', nameEn: 'Omelette', aliases: ['омлет', 'omelet'], caloriesPer100g: 184, proteinPer100g: 9.6, fatPer100g: 14.3, carbsPer100g: 1.8, defaultPortionG: 150, category: 'eggs' },
  { id: 'fried-eggs', nameUk: 'Яєчня', nameEn: 'Fried eggs', aliases: ['яєчня', 'egg'], caloriesPer100g: 200, proteinPer100g: 13.0, fatPer100g: 15.5, carbsPer100g: 1.0, defaultPortionG: 120, category: 'eggs' },
  { id: 'cottage-5', nameUk: 'Сир кисломолочний 5%', nameEn: 'Cottage cheese 5%', aliases: ['творог', 'сир', 'cottage'], caloriesPer100g: 121, proteinPer100g: 17.2, fatPer100g: 5.0, carbsPer100g: 1.8, defaultPortionG: 150, category: 'dairy' },
  { id: 'cottage-0', nameUk: 'Сир кисломолочний нежирний', nameEn: 'Fat-free cottage cheese', aliases: ['творог', 'сир', 'cottage'], caloriesPer100g: 71, proteinPer100g: 16.0, fatPer100g: 0.6, carbsPer100g: 1.3, defaultPortionG: 150, category: 'dairy' },
  { id: 'cottage-9', nameUk: 'Сир кисломолочний 9%', nameEn: 'Cottage cheese 9%', aliases: ['творог', 'сир', 'cottage'], caloriesPer100g: 159, proteinPer100g: 16.0, fatPer100g: 9.0, carbsPer100g: 2.0, defaultPortionG: 150, category: 'dairy' },
  { id: 'sour-cream-15', nameUk: 'Сметана 15%', nameEn: 'Sour cream 15%', aliases: ['сметана', 'sour cream'], caloriesPer100g: 162, proteinPer100g: 2.6, fatPer100g: 15.0, carbsPer100g: 3.0, defaultPortionG: 30, category: 'dairy' },
  { id: 'sour-cream-20', nameUk: 'Сметана 20%', nameEn: 'Sour cream 20%', aliases: ['сметана', 'sour cream'], caloriesPer100g: 206, proteinPer100g: 2.8, fatPer100g: 20.0, carbsPer100g: 3.2, defaultPortionG: 30, category: 'dairy' },
  { id: 'kefir-25', nameUk: 'Кефір 2,5%', nameEn: 'Kefir 2.5%', aliases: ['кефір', 'kefir'], caloriesPer100g: 53, proteinPer100g: 2.9, fatPer100g: 2.5, carbsPer100g: 4.0, defaultPortionG: 250, category: 'dairy' },
  { id: 'milk-25', nameUk: 'Молоко 2,5%', nameEn: 'Milk 2.5%', aliases: ['молоко', 'milk'], caloriesPer100g: 52, proteinPer100g: 2.8, fatPer100g: 2.5, carbsPer100g: 4.7, defaultPortionG: 200, category: 'dairy' },
  { id: 'yogurt-plain', nameUk: 'Йогурт натуральний 2%', nameEn: 'Plain yogurt 2%', aliases: ['йогурт', 'yogurt'], caloriesPer100g: 60, proteinPer100g: 4.3, fatPer100g: 2.0, carbsPer100g: 6.0, defaultPortionG: 150, category: 'dairy' },
  { id: 'ryazhenka', nameUk: 'Ряжанка 4%', nameEn: 'Ryazhenka (baked milk) 4%', aliases: ['ряженка', 'ryazhenka'], caloriesPer100g: 67, proteinPer100g: 2.9, fatPer100g: 4.0, carbsPer100g: 4.2, defaultPortionG: 250, category: 'dairy' },
  { id: 'cheese-gouda', nameUk: 'Сир твердий (голландський)', nameEn: 'Hard cheese (Gouda-type)', aliases: ['сир', 'cheese'], caloriesPer100g: 350, proteinPer100g: 26.0, fatPer100g: 26.5, carbsPer100g: 0.0, defaultPortionG: 30, category: 'dairy' },
  { id: 'brynza', nameUk: 'Бринза', nameEn: 'Brynza (brined cheese)', aliases: ['бринза', 'feta'], caloriesPer100g: 262, proteinPer100g: 17.9, fatPer100g: 20.1, carbsPer100g: 0.0, defaultPortionG: 50, category: 'dairy' },
  { id: 'butter', nameUk: 'Масло вершкове 82,5%', nameEn: 'Butter 82.5%', aliases: ['масло', 'butter'], caloriesPer100g: 748, proteinPer100g: 0.5, fatPer100g: 82.5, carbsPer100g: 0.8, defaultPortionG: 10, category: 'dairy' },
  { id: 'rye-bread', nameUk: 'Хліб житній', nameEn: 'Rye bread', aliases: ['хліб', 'rye'], caloriesPer100g: 214, proteinPer100g: 6.6, fatPer100g: 1.2, carbsPer100g: 40.0, defaultPortionG: 40, category: 'bakery' },
  { id: 'white-bread', nameUk: 'Хліб білий (батон)', nameEn: 'White bread (baton)', aliases: ['хліб', 'батон', 'bread'], caloriesPer100g: 262, proteinPer100g: 7.5, fatPer100g: 2.9, carbsPer100g: 51.0, defaultPortionG: 40, category: 'bakery' },
  { id: 'pampushky', nameUk: 'Пампушки з часником', nameEn: 'Garlic pampushky', aliases: ['пампушки', 'pampushky'], caloriesPer100g: 290, proteinPer100g: 7.0, fatPer100g: 8.5, carbsPer100g: 47.0, defaultPortionG: 60, category: 'bakery' },
  { id: 'pirozhki-cabbage-baked', nameUk: 'Пиріжки з капустою печені', nameEn: 'Baked cabbage pirozhki', aliases: ['пиріжки', 'pirozhki'], caloriesPer100g: 215, proteinPer100g: 5.5, fatPer100g: 7.5, carbsPer100g: 32.0, defaultPortionG: 80, category: 'bakery' },
  { id: 'pirozhki-potato-fried', nameUk: 'Пиріжки з картоплею смажені', nameEn: 'Fried potato pirozhki', aliases: ['пиріжки', 'pirozhki'], caloriesPer100g: 260, proteinPer100g: 5.0, fatPer100g: 11.0, carbsPer100g: 35.0, defaultPortionG: 80, category: 'bakery' },
  { id: 'olivier', nameUk: 'Салат «Олів’є»', nameEn: 'Olivier salad', aliases: ['олів’є', 'оливье', 'olivier'], caloriesPer100g: 185, proteinPer100g: 5.0, fatPer100g: 14.5, carbsPer100g: 9.0, defaultPortionG: 200, category: 'salads' },
  { id: 'vinegret', nameUk: 'Вінегрет', nameEn: 'Vinegret (beet salad)', aliases: ['вінегрет', 'beet', 'vinaigrette'], caloriesPer100g: 80, proteinPer100g: 1.6, fatPer100g: 5.0, carbsPer100g: 8.0, defaultPortionG: 200, category: 'salads' },
  { id: 'shuba', nameUk: 'Оселедець під шубою', nameEn: 'Herring under a fur coat', aliases: ['шуба', 'shuba'], caloriesPer100g: 190, proteinPer100g: 5.0, fatPer100g: 14.0, carbsPer100g: 10.0, defaultPortionG: 200, category: 'salads' },
  { id: 'mimosa', nameUk: 'Салат «Мімоза»', nameEn: 'Mimosa salad', aliases: ['мімоза', 'mimosa'], caloriesPer100g: 210, proteinPer100g: 7.0, fatPer100g: 17.0, carbsPer100g: 6.0, defaultPortionG: 200, category: 'salads' },
  { id: 'greek-salad', nameUk: 'Грецький салат', nameEn: 'Greek salad', aliases: ['грецький', 'greek'], caloriesPer100g: 110, proteinPer100g: 2.5, fatPer100g: 9.0, carbsPer100g: 4.5, defaultPortionG: 200, category: 'salads' },
  { id: 'cabbage-salad', nameUk: 'Салат із капусти з олією', nameEn: 'Cabbage salad with oil', aliases: ['капуста', 'coleslaw'], caloriesPer100g: 70, proteinPer100g: 1.2, fatPer100g: 4.5, carbsPer100g: 6.0, defaultPortionG: 150, category: 'salads' },
  { id: 'cucumber-tomato-salad', nameUk: 'Салат огірки й помідори з олією', nameEn: 'Cucumber-tomato salad with oil', aliases: ['огірки', 'помідори', 'salad'], caloriesPer100g: 65, proteinPer100g: 1.0, fatPer100g: 5.0, carbsPer100g: 3.5, defaultPortionG: 200, category: 'salads' },
  { id: 'cabbage-stewed', nameUk: 'Капуста тушкована', nameEn: 'Stewed cabbage', aliases: ['капуста', 'cabbage'], caloriesPer100g: 75, proteinPer100g: 2.0, fatPer100g: 4.0, carbsPer100g: 8.0, defaultPortionG: 200, category: 'sides' },
  { id: 'zucchini-fried', nameUk: 'Кабачки смажені', nameEn: 'Fried zucchini', aliases: ['кабачки', 'zucchini'], caloriesPer100g: 105, proteinPer100g: 1.5, fatPer100g: 7.0, carbsPer100g: 8.0, defaultPortionG: 150, category: 'sides' },
  { id: 'zucchini-caviar', nameUk: 'Ікра кабачкова', nameEn: 'Zucchini caviar', aliases: ['ікра', 'кабачки'], caloriesPer100g: 83, proteinPer100g: 1.5, fatPer100g: 4.8, carbsPer100g: 8.5, defaultPortionG: 100, category: 'sides' },
  { id: 'eggplant-caviar', nameUk: 'Ікра баклажанна', nameEn: 'Eggplant caviar', aliases: ['ікра', 'баклажан', 'eggplant'], caloriesPer100g: 146, proteinPer100g: 1.7, fatPer100g: 12.0, carbsPer100g: 7.0, defaultPortionG: 100, category: 'sides' },
  { id: 'sauerkraut', nameUk: 'Квашена капуста', nameEn: 'Sauerkraut', aliases: ['капуста', 'sauerkraut'], caloriesPer100g: 19, proteinPer100g: 1.8, fatPer100g: 0.1, carbsPer100g: 2.2, defaultPortionG: 100, category: 'sides' },
  { id: 'pickled-cucumber', nameUk: 'Мариновані огірки', nameEn: 'Pickled cucumbers', aliases: ['огірки', 'pickles'], caloriesPer100g: 15, proteinPer100g: 0.8, fatPer100g: 0.1, carbsPer100g: 2.0, defaultPortionG: 100, category: 'sides' },
  { id: 'herring-salted', nameUk: 'Оселедець солоний', nameEn: 'Salted herring', aliases: ['оселедець', 'herring'], caloriesPer100g: 217, proteinPer100g: 17.7, fatPer100g: 16.5, carbsPer100g: 0.0, defaultPortionG: 100, category: 'fish' },
  { id: 'pollock-boiled', nameUk: 'Минтай відварений', nameEn: 'Boiled pollock', aliases: ['минтай', 'pollock'], caloriesPer100g: 72, proteinPer100g: 16.0, fatPer100g: 1.0, carbsPer100g: 0.0, defaultPortionG: 150, category: 'fish' },
  { id: 'mackerel-baked', nameUk: 'Скумбрія запечена', nameEn: 'Baked mackerel', aliases: ['скумбрія', 'mackerel'], caloriesPer100g: 190, proteinPer100g: 20.0, fatPer100g: 12.0, carbsPer100g: 0.0, defaultPortionG: 150, category: 'fish' },
  { id: 'salmon-baked', nameUk: 'Лосось запечений', nameEn: 'Baked salmon', aliases: ['лосось', 'сьомга', 'salmon'], caloriesPer100g: 206, proteinPer100g: 22.0, fatPer100g: 13.0, carbsPer100g: 0.0, defaultPortionG: 150, category: 'fish' },
  { id: 'tuna-canned-water', nameUk: 'Тунець консервований у власному соку', nameEn: 'Canned tuna in water', aliases: ['тунець', 'tuna'], caloriesPer100g: 96, proteinPer100g: 21.0, fatPer100g: 1.0, carbsPer100g: 0.0, defaultPortionG: 100, category: 'fish' },
  { id: 'sprats-oil', nameUk: 'Шпроти в олії', nameEn: 'Sprats in oil', aliases: ['шпроти', 'sprats'], caloriesPer100g: 363, proteinPer100g: 17.5, fatPer100g: 32.4, carbsPer100g: 0.0, defaultPortionG: 50, category: 'fish' },
  { id: 'kompot', nameUk: 'Компот із сухофруктів', nameEn: 'Dried-fruit compote (uzvar)', aliases: ['компот', 'узвар', 'compote'], caloriesPer100g: 60, proteinPer100g: 0.5, fatPer100g: 0.0, carbsPer100g: 14.0, defaultPortionG: 250, category: 'drinks' },
  { id: 'kisel', nameUk: 'Кисіль фруктовий', nameEn: 'Fruit kissel', aliases: ['кисіль', 'kissel'], caloriesPer100g: 60, proteinPer100g: 0.2, fatPer100g: 0.0, carbsPer100g: 15.0, defaultPortionG: 250, category: 'drinks' },
  { id: 'honey', nameUk: 'Мед', nameEn: 'Honey', aliases: ['мед', 'honey'], caloriesPer100g: 329, proteinPer100g: 0.8, fatPer100g: 0.0, carbsPer100g: 81.5, defaultPortionG: 20, category: 'sweets' },
  { id: 'jam', nameUk: 'Варення', nameEn: 'Fruit jam', aliases: ['варення', 'jam'], caloriesPer100g: 265, proteinPer100g: 0.3, fatPer100g: 0.2, carbsPer100g: 70.0, defaultPortionG: 30, category: 'sweets' },
  { id: 'ice-cream-plombir', nameUk: 'Морозиво пломбір', nameEn: 'Plombir ice cream', aliases: ['морозиво', 'ice cream'], caloriesPer100g: 227, proteinPer100g: 3.2, fatPer100g: 15.0, carbsPer100g: 20.0, defaultPortionG: 70, category: 'sweets' },
];
