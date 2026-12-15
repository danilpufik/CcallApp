import { suggestForRemaining, type RemainingCandidate } from './remaining-suggestions';

function candidate(overrides: Partial<RemainingCandidate> & Pick<RemainingCandidate, 'id' | 'name' | 'kcal'>): RemainingCandidate {
  return {
    kind: 'saved-food',
    proteinG: 10,
    carbsG: 5,
    fatG: 5,
    portionLabel: '100 g',
    ...overrides,
  };
}

describe('suggestForRemaining', () => {
  it('returns nothing when there is no meaningful calorie budget left', () => {
    const candidates = [candidate({ id: '1', name: 'Yogurt', kcal: 100 })];
    expect(suggestForRemaining({ remaining: { kcal: 119, proteinG: 20 }, candidates })).toEqual([]);
    expect(suggestForRemaining({ remaining: { kcal: 0, proteinG: 20 }, candidates })).toEqual([]);
  });

  it('returns nothing when there are no candidates', () => {
    expect(suggestForRemaining({ remaining: { kcal: 400, proteinG: 20 }, candidates: [] })).toEqual([]);
  });

  it('treats a negative remaining calorie budget the same as "nothing left"', () => {
    const candidates = [candidate({ id: '1', name: 'Yogurt', kcal: 100 })];
    expect(suggestForRemaining({ remaining: { kcal: -50, proteinG: 20 }, candidates })).toEqual([]);
  });

  const KINDS = ['saved-food', 'recipe', 'recent'] as const;
  function manyCandidates(count: number) {
    return Array.from({ length: count }, (_, i) => candidate({ id: String(i), name: `Food ${i}`, kcal: 150, kind: KINDS[i % 3] }));
  }

  it('never returns more than maxResults (default 3)', () => {
    // 6 candidates split evenly across all 3 kinds — nothing here would be
    // trimmed by the "max 2 per kind" diversity rule, so this isolates the
    // default maxResults cap specifically.
    const result = suggestForRemaining({ remaining: { kcal: 500, proteinG: 1 }, candidates: manyCandidates(6) });
    expect(result.length).toBe(3);
  });

  it('respects a custom maxResults', () => {
    const result = suggestForRemaining({ remaining: { kcal: 500, proteinG: 1 }, candidates: manyCandidates(6), maxResults: 5 });
    expect(result.length).toBe(5);
  });

  it('only keeps candidates that fit the remaining calories (>=40 and <= remaining)', () => {
    const tooSmall = candidate({ id: 'small', name: 'Mint', kcal: 10 });
    const tooBig = candidate({ id: 'big', name: 'Feast', kcal: 1000 });
    const justRight = candidate({ id: 'ok', name: 'Soup', kcal: 200 });
    const result = suggestForRemaining({ remaining: { kcal: 400, proteinG: 1 }, candidates: [tooSmall, tooBig, justRight] });
    expect(result.map((c) => c.id)).toEqual(['ok']);
  });

  it('prioritizes protein-rich candidates when protein is actually short', () => {
    const highProtein = candidate({ id: 'protein', name: 'Chicken breast', kcal: 200, proteinG: 35 });
    const lowProtein = candidate({ id: 'carb', name: 'White rice', kcal: 200, proteinG: 2 });
    const result = suggestForRemaining({ remaining: { kcal: 400, proteinG: 40 }, candidates: [lowProtein, highProtein] });
    expect(result[0]!.id).toBe('protein');
  });

  it('falls back to calorie fit when there is no real protein shortfall', () => {
    // Same (zero) protein on both sides isolates the kcal-fit comparison;
    // neither crosses the 70%-of-remaining oversize threshold.
    const closerFit = candidate({ id: 'close', name: 'Apple', kcal: 200, proteinG: 0 });
    const looseFit = candidate({ id: 'loose', name: 'Nuts', kcal: 80, proteinG: 0 });
    const result = suggestForRemaining({ remaining: { kcal: 300, proteinG: 0 }, candidates: [looseFit, closerFit] });
    expect(result[0]!.id).toBe('close');
  });

  it('never includes more than 2 candidates of the same kind', () => {
    const candidates: RemainingCandidate[] = [
      candidate({ id: 's1', name: 'Saved 1', kcal: 150, kind: 'saved-food' }),
      candidate({ id: 's2', name: 'Saved 2', kcal: 150, kind: 'saved-food' }),
      candidate({ id: 's3', name: 'Saved 3', kcal: 150, kind: 'saved-food' }),
      candidate({ id: 'r1', name: 'Recipe 1', kcal: 150, kind: 'recipe' }),
    ];
    const result = suggestForRemaining({ remaining: { kcal: 500, proteinG: 1 }, candidates, maxResults: 3 });
    const savedFoodCount = result.filter((c) => c.kind === 'saved-food').length;
    expect(savedFoodCount).toBeLessThanOrEqual(2);
    expect(result.some((c) => c.kind === 'recipe')).toBe(true);
  });

  it('drops duplicate names (case-insensitive), keeping the first occurrence', () => {
    const first = candidate({ id: 'first', name: 'Greek Yogurt', kcal: 150 });
    const duplicate = candidate({ id: 'duplicate', name: 'greek yogurt', kcal: 150 });
    const result = suggestForRemaining({ remaining: { kcal: 400, proteinG: 1 }, candidates: [first, duplicate] });
    expect(result.map((c) => c.id)).toEqual(['first']);
  });

  it('is deterministic: identical input produces identical output across calls', () => {
    const candidates = Array.from({ length: 5 }, (_, i) => candidate({ id: String(i), name: `Food ${i}`, kcal: 150, kind: 'recent' }));
    const input = { remaining: { kcal: 500, proteinG: 1 }, candidates };
    const first = suggestForRemaining(input);
    const second = suggestForRemaining(input);
    expect(second).toEqual(first);
  });

  it('breaks score ties by name, ascending', () => {
    const b = candidate({ id: 'b', name: 'Banana', kcal: 150 });
    const a = candidate({ id: 'a', name: 'Apricot', kcal: 150 });
    const result = suggestForRemaining({ remaining: { kcal: 500, proteinG: 1 }, candidates: [b, a] });
    expect(result.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('does not penalize an oversized portion when it genuinely covers a protein shortfall', () => {
    const bigAndProteinRich = candidate({ id: 'big-protein', name: 'Protein bowl', kcal: 380, proteinG: 45 });
    const smallAndProteinPoor = candidate({ id: 'small-carb', name: 'Crackers', kcal: 60, proteinG: 1 });
    const result = suggestForRemaining({ remaining: { kcal: 400, proteinG: 45 }, candidates: [smallAndProteinPoor, bigAndProteinRich] });
    expect(result[0]!.id).toBe('big-protein');
  });
});
