import { mimeTypeToUti } from './deliver-file';

describe('mimeTypeToUti', () => {
  it('maps text/csv to the CSV UTI', () => {
    expect(mimeTypeToUti('text/csv')).toBe('public.comma-separated-values-text');
  });

  it('maps application/json to the JSON UTI', () => {
    expect(mimeTypeToUti('application/json')).toBe('public.json');
  });

  it('falls back to public.data for an unknown mime type', () => {
    expect(mimeTypeToUti('application/octet-stream')).toBe('public.data');
  });
});
