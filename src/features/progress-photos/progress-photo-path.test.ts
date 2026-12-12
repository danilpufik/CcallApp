import { buildProgressPhotoPath, extensionFromAsset } from './progress-photo-path';

describe('extensionFromAsset', () => {
  it('maps a known mimeType to its extension', () => {
    expect(extensionFromAsset({ mimeType: 'image/jpeg' })).toBe('jpg');
    expect(extensionFromAsset({ mimeType: 'image/png' })).toBe('png');
    expect(extensionFromAsset({ mimeType: 'image/HEIC' })).toBe('heic');
  });

  it('falls back to the fileName extension when mimeType is unknown or missing', () => {
    expect(extensionFromAsset({ mimeType: null, fileName: 'photo.webp' })).toBe('webp');
    expect(extensionFromAsset({ mimeType: 'application/octet-stream', fileName: 'photo.PNG' })).toBe('png');
  });

  it('falls back to jpg when neither mimeType nor a usable fileName extension is present', () => {
    expect(extensionFromAsset({})).toBe('jpg');
    expect(extensionFromAsset({ fileName: 'no-extension' })).toBe('jpg');
    expect(extensionFromAsset({ fileName: 'photo.' })).toBe('jpg');
  });
});

describe('buildProgressPhotoPath', () => {
  it('joins userId/id.extension', () => {
    expect(buildProgressPhotoPath('user-1', 'photo-1', 'jpg')).toBe('user-1/photo-1.jpg');
  });
});
