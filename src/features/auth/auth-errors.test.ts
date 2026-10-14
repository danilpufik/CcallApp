import { getAuthErrorKey, getAuthErrorMessage } from './auth-errors';
import type { TFunction } from 'i18next';

const KNOWN_SUBSTRINGS: [string, string][] = [
  ['Invalid login credentials', 'errors.invalidCredentials'],
  ['User already registered', 'errors.emailAlreadyRegistered'],
  ['already been registered', 'errors.emailAlreadyRegistered'],
  ['Password should be at least', 'errors.passwordTooShort'],
  ['Token has expired or is invalid', 'errors.invalidOrExpiredCode'],
  ['Email not confirmed', 'errors.emailNotConfirmed'],
  ['Unable to validate email address', 'errors.invalidEmailFormat'],
  ['Network request failed', 'errors.noInternetConnection'],
  ['For security purposes, you can only request this after', 'errors.rateLimited'],
  ['Missing Authorization header', 'errors.missingAuthHeader'],
  ['Invalid or expired session', 'errors.expiredSession'],
];

describe('getAuthErrorKey', () => {
  it.each(KNOWN_SUBSTRINGS)('maps %j to %j', (substring, key) => {
    expect(getAuthErrorKey(substring)).toBe(key);
  });

  it('matches when the substring appears inside a longer message', () => {
    expect(getAuthErrorKey('AuthApiError: Invalid login credentials (400)')).toBe('errors.invalidCredentials');
  });

  it('returns null for unrecognized text', () => {
    expect(getAuthErrorKey('Something completely unrelated went wrong')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(getAuthErrorKey('')).toBeNull();
  });
});

describe('getAuthErrorMessage', () => {
  const t = ((key: string) => `TRANSLATED:${key}`) as TFunction;

  it('returns the translated key when the message is recognized', () => {
    expect(getAuthErrorMessage('Invalid login credentials', t)).toBe('TRANSLATED:errors.invalidCredentials');
  });

  it('returns the raw message unchanged when it is not recognized', () => {
    expect(getAuthErrorMessage('Some unrecognized Supabase error', t)).toBe('Some unrecognized Supabase error');
  });
});
