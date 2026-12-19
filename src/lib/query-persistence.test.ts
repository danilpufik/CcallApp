import type { Query } from '@tanstack/react-query';

import { shouldPersistQuery } from './query-persistence';

function fakeQuery(queryKey: unknown[], status: 'pending' | 'error' | 'success'): Query {
  return { queryKey, state: { status } } as unknown as Query;
}

describe('shouldPersistQuery', () => {
  it.each([
    ['food-logs', 'a-user', '2026-01-01'],
    ['weight-logs', 'a-user', 90],
    ['profile', 'a-user'],
    ['water-logs', 'a-user', '2026-01-01'],
    ['saved-foods', 'a-user'],
    ['food-recents', 'a-user'],
    ['daily-totals', 'a-user', 90],
    ['recipes', 'a-user'],
    ['meal-plan', 'a-user', '2026-01-05'],
    ['workout-logs', 'a-user', '2026-01-05'],
    ['logged-dates', 'a-user'],
  ])('persists a successful %s query', (...queryKey) => {
    expect(shouldPersistQuery(fakeQuery(queryKey, 'success'))).toBe(true);
  });

  it.each(['pending', 'error'] as const)('does not persist a %s food-logs query', (status) => {
    expect(shouldPersistQuery(fakeQuery(['food-logs', 'a-user', '2026-01-01'], status))).toBe(false);
  });

  it('does not persist the product-search query (not disk-cached by design)', () => {
    expect(shouldPersistQuery(fakeQuery(['off-search', 'kefir'], 'success'))).toBe(false);
  });

  it('does not persist an unknown query key', () => {
    expect(shouldPersistQuery(fakeQuery(['something-else', 'a-user'], 'success'))).toBe(false);
  });

  it('does not persist progress photos (their signedUrl expires, so it must never be read back from disk)', () => {
    expect(shouldPersistQuery(fakeQuery(['progress-photos', 'a-user'], 'success'))).toBe(false);
  });
});
