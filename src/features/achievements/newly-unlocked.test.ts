import { computeNewlyUnlocked } from './newly-unlocked';

describe('computeNewlyUnlocked', () => {
  it('returns unlocked ids that have not been seen yet', () => {
    expect(computeNewlyUnlocked(['a', 'b', 'c'], ['a'])).toEqual(['b', 'c']);
  });

  it('returns nothing when everything unlocked has already been seen', () => {
    expect(computeNewlyUnlocked(['a', 'b'], ['a', 'b', 'c'])).toEqual([]);
  });

  it('returns everything unlocked when nothing has been seen yet', () => {
    expect(computeNewlyUnlocked(['a', 'b'], [])).toEqual(['a', 'b']);
  });

  it('preserves the order of unlockedIds', () => {
    expect(computeNewlyUnlocked(['c', 'a', 'b'], ['a'])).toEqual(['c', 'b']);
  });

  it('does not mutate its inputs', () => {
    const unlockedIds = ['a', 'b'];
    const seenIds = ['a'];
    computeNewlyUnlocked(unlockedIds, seenIds);
    expect(unlockedIds).toEqual(['a', 'b']);
    expect(seenIds).toEqual(['a']);
  });
});
