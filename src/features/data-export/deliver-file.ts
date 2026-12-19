import { Platform, Share } from 'react-native';

/**
 * Web: a `Blob` + a throwaway `<a download>` click — no native file-save
 * dialog exists in the browser sandbox, this is the standard workaround.
 * Native: no `expo-file-system`/`expo-sharing` in this project (checked
 * `package.json` — neither is a dependency, and nothing may be installed
 * for this task), so there is no real file to hand off to a share sheet;
 * `Share.share` with the file's text content in `message` is the best
 * available fallback — the recipient app/user decides how to save it. This
 * is a real limitation for a large backup: iOS's `Share.share` message has
 * no documented hard limit but very large strings can fail silently on
 * some share targets, so this is "best effort", not guaranteed for every
 * account size.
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
  await Share.share({ message: content });
}
