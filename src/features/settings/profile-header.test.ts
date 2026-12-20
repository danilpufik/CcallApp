import { getProfileHeader } from './profile-header';

describe('getProfileHeader', () => {
  it('uses the email and its first letter, upper-cased, when linked', () => {
    expect(getProfileHeader({ isAnonymous: false, email: 'nina@example.com', guestName: 'Guest' })).toEqual({
      letter: 'N',
      displayName: 'nina@example.com',
    });
  });

  it('falls back to the guest name/letter when anonymous', () => {
    expect(getProfileHeader({ isAnonymous: true, email: null, guestName: 'Гість' })).toEqual({
      letter: 'Г',
      displayName: 'Гість',
    });
  });

  it('falls back to the guest name/letter when email is missing even if not anonymous', () => {
    expect(getProfileHeader({ isAnonymous: false, email: null, guestName: 'Guest' })).toEqual({
      letter: 'G',
      displayName: 'Guest',
    });
  });

  it('falls back to the guest name/letter when email is empty/whitespace', () => {
    expect(getProfileHeader({ isAnonymous: false, email: '   ', guestName: 'Guest' })).toEqual({
      letter: 'G',
      displayName: 'Guest',
    });
  });

  it('takes a whole Unicode code point, not a UTF-16 half of a surrogate pair', () => {
    // U+20000 is outside the BMP — in UTF-16 it's a surrogate pair, so
    // `.charAt(0)`/`[0]` indexing would slice it in half.
    const result = getProfileHeader({ isAnonymous: false, email: '\u{20000}name@example.com', guestName: 'Guest' });
    expect(result.letter).toBe('\u{20000}'.toLocaleUpperCase());
    expect([...result.letter]).toHaveLength(1);
  });
});
