import type { TFunction } from 'i18next';

const KNOWN_ERRORS: [substring: string, i18nKey: string][] = [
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

export function getAuthErrorKey(message: string): string | null {
  const match = KNOWN_ERRORS.find(([substring]) => message.includes(substring));
  return match ? match[1] : null;
}

export function getAuthErrorMessage(message: string, t: TFunction): string {
  const key = getAuthErrorKey(message);
  return key ? t(key) : message;
}
