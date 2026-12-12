const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

type PickedAssetMeta = { mimeType?: string | null; fileName?: string | null };

/** Falls back to the asset's fileName extension, then to 'jpg' — picker
 * assets don't always carry a mimeType on every platform. */
export function extensionFromAsset(asset: PickedAssetMeta): string {
  const byMime = asset.mimeType ? EXTENSION_BY_MIME[asset.mimeType.toLowerCase()] : undefined;
  if (byMime) {
    return byMime;
  }
  const fromName = asset.fileName?.split('.').pop();
  if (fromName && /^[a-zA-Z0-9]{2,5}$/.test(fromName)) {
    return fromName.toLowerCase();
  }
  return 'jpg';
}

/** Objects live at "<user id>/<photo id>.<ext>" — the leading folder segment
 * is what the bucket's RLS policies check against `auth.uid()`. */
export function buildProgressPhotoPath(userId: string, id: string, extension: string): string {
  return `${userId}/${id}.${extension}`;
}
