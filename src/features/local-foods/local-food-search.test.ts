import { localFoodDisplayName, normalizeSearchText, searchLocalFoods } from './local-food-search';

describe('normalizeSearchText', () => {
  it('lower-cases and folds ё/ґ', () => {
    expect(normalizeSearchText('Ёжик Ґанок')).toBe('ежик ганок');
  });

  it('strips apostrophes without leaving a gap', () => {
    expect(normalizeSearchText("Олів'є")).toBe('олівє');
    expect(normalizeSearchText('Олів’є')).toBe('олівє');
    expect(normalizeSearchText('Олівʼє')).toBe('олівє');
  });

  it('turns other punctuation into whitespace and collapses it', () => {
    expect(normalizeSearchText('Потato   pancakes (deruny)!')).toBe('потato pancakes deruny');
  });

  it('trims leading/trailing whitespace', () => {
    expect(normalizeSearchText('  борщ  ')).toBe('борщ');
  });

  it('leaves і/ї untouched', () => {
    expect(normalizeSearchText('Їжа і їжа')).toBe('їжа і їжа');
  });
});

describe('localFoodDisplayName', () => {
  it('shows the Ukrainian name for uk and the English name otherwise', () => {
    const food = searchLocalFoods('борщ', 'uk', 1)[0]!;
    expect(localFoodDisplayName(food, 'uk')).toBe(food.nameUk);
    expect(localFoodDisplayName(food, 'en')).toBe(food.nameEn);
    expect(localFoodDisplayName(food, 'fr')).toBe(food.nameEn);
  });
});

describe('searchLocalFoods', () => {
  it('finds every borscht for "борщ"', () => {
    const result = searchLocalFoods('борщ', 'uk', 8);
    expect(result.map((f) => f.id).sort()).toEqual(['borscht-lean', 'borscht-meat', 'green-borscht'].sort());
  });

  it('finds varenyky by the Ukrainian name or the transliteration', () => {
    const byUk = searchLocalFoods('вареники', 'uk', 8);
    const byTransliteration = searchLocalFoods('varenyky', 'en', 8);
    expect(byUk.length).toBeGreaterThan(0);
    expect(byTransliteration.length).toBeGreaterThan(0);
    expect(byUk.every((f) => f.id.startsWith('varenyky'))).toBe(true);
    expect(byTransliteration.every((f) => f.id.startsWith('varenyky'))).toBe(true);
  });

  it('finds draniki by the Ukrainian name or an alias transliteration', () => {
    const byUk = searchLocalFoods('деруни', 'uk', 8);
    const byAlias = searchLocalFoods('draniki', 'en', 8);
    expect(byUk.some((f) => f.id === 'draniki')).toBe(true);
    expect(byAlias.some((f) => f.id === 'draniki')).toBe(true);
  });

  it('finds "Olivier" salad through a straight apostrophe in the query', () => {
    const result = searchLocalFoods("олів'є", 'uk', 8);
    expect(result.some((f) => f.id === 'olivier')).toBe(true);
  });

  it('is case-insensitive', () => {
    const lower = searchLocalFoods('борщ', 'uk', 8);
    const upper = searchLocalFoods('БОРЩ', 'uk', 8);
    expect(upper.map((f) => f.id)).toEqual(lower.map((f) => f.id));
  });

  it('matches by prefix, not just exact words', () => {
    const result = searchLocalFoods('вар', 'uk', 8);
    expect(result.some((f) => f.id.startsWith('varenyky'))).toBe(true);
  });

  it('returns nothing for an empty or too-short query', () => {
    expect(searchLocalFoods('', 'uk')).toEqual([]);
    expect(searchLocalFoods('а', 'uk')).toEqual([]);
  });

  it('accepts a 2-character query', () => {
    expect(searchLocalFoods('си', 'uk', 8).length).toBeGreaterThan(0);
  });

  it('respects a custom limit', () => {
    // "суп" (soup) appears as a name/alias word in well over 3 entries.
    const unlimited = searchLocalFoods('суп', 'uk', 50);
    const limited = searchLocalFoods('суп', 'uk', 3);
    expect(unlimited.length).toBeGreaterThan(3);
    expect(limited.length).toBe(3);
    expect(limited).toEqual(unlimited.slice(0, 3));
  });

  it('is deterministic across repeated calls', () => {
    const first = searchLocalFoods('ка', 'uk', 8);
    const second = searchLocalFoods('ка', 'uk', 8);
    expect(second).toEqual(first);
  });

  it('searches every field regardless of the interface language', () => {
    const englishQueryUkInterface = searchLocalFoods('borscht', 'uk', 8);
    const ukrainianQueryEnInterface = searchLocalFoods('борщ', 'en', 8);
    expect(englishQueryUkInterface.some((f) => f.id === 'borscht-meat')).toBe(true);
    expect(ukrainianQueryEnInterface.some((f) => f.id === 'borscht-meat')).toBe(true);
  });

  it('ranks a whole-name prefix match above a mid-name word match', () => {
    // "Борщ" entries start with "борщ" (tier 0); "Зелений борщ..." only
    // contains it as a later word (tier 1) — it must rank behind them.
    const result = searchLocalFoods('борщ', 'uk', 8);
    const greenIndex = result.findIndex((f) => f.id === 'green-borscht');
    const leanIndex = result.findIndex((f) => f.id === 'borscht-lean');
    expect(leanIndex).toBeGreaterThanOrEqual(0);
    expect(greenIndex).toBeGreaterThan(leanIndex);
  });
});
