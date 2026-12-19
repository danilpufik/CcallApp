import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Platform, Share } from 'react-native';

// iOS maps a UTI to a canonical filename extension when it can, which is how
// the share sheet infers the file's type (see expo-sharing's `SharingOptions`
// doc) — `mimeType` alone is only a fallback for types iOS can't map. Add a
// case here whenever a new dataset introduces another file type.
export function mimeTypeToUti(mimeType: string): string {
  switch (mimeType) {
    case 'text/csv':
      return 'public.comma-separated-values-text';
    case 'application/json':
      return 'public.json';
    default:
      return 'public.data';
  }
}

/**
 * Web: a `Blob` + a throwaway `<a download>` click — no native file-save
 * dialog exists in the browser sandbox, this is the standard workaround.
 * Native: write a real file into the cache directory and hand it to the
 * system share sheet (`expo-sharing`) so the user can save it to Files /
 * AirDrop / mail it, same as any other app's export. `File#write` both
 * creates the file if it's missing and truncates it if it already exists
 * (confirmed in `expo-file-system`'s iOS/Android native sources), so a
 * same-day repeat export never hits a "file already exists" error. Falls
 * back to the old text-only `Share.share` when the share sheet itself is
 * unavailable (checked via `isAvailableAsync`, per expo-sharing's own docs).
 */
export async function deliverFile(filename: string, content: string, mimeType: string): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  if (!(await isAvailableAsync())) {
    await Share.share({ message: content });
    return;
  }

  const file = new File(Paths.cache, filename);
  try {
    await file.write(content);
    // Both the iOS and Android native modules resolve this promise
    // unconditionally once the share sheet closes, whether the user picked
    // an app or cancelled — there is no separate cancellation rejection to
    // handle here.
    await shareAsync(file.uri, { mimeType, UTI: mimeTypeToUti(mimeType), dialogTitle: filename });
  } finally {
    try {
      file.delete();
    } catch {
      // Best-effort cleanup only — a failed delete must not mask a
      // successful export, and the cache dir is reclaimable by the OS.
    }
  }
}
