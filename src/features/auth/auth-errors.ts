const KNOWN_ERRORS: [substring: string, translation: string][] = [
  ['Invalid login credentials', 'Неправильний email або пароль'],
  ['User already registered', 'Цей email вже зареєстровано'],
  ['already been registered', 'Цей email вже зареєстровано'],
  ['Password should be at least', 'Пароль закороткий (мінімум 6 символів)'],
  ['Token has expired or is invalid', 'Код невірний або застарів. Спробуйте ще раз'],
  ['Email not confirmed', 'Email ще не підтверджено'],
  ['Unable to validate email address', 'Некоректний формат email'],
  ['Network request failed', 'Немає з’єднання з інтернетом'],
  ['For security purposes, you can only request this after', 'З міркувань безпеки повторний запит можна зробити лише через деякий час. Спробуйте пізніше'],
];

export function translateAuthError(message: string): string {
  const match = KNOWN_ERRORS.find(([substring]) => message.includes(substring));
  return match ? match[1] : message;
}
