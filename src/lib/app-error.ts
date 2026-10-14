export class AppError extends Error {
  constructor(public readonly i18nKey: string) {
    super(i18nKey);
    this.name = 'AppError';
  }
}
