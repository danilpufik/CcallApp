import { Platform, Share } from 'react-native';

/**
 * Web: a `Blob` + a throwaway `<a download>` click — no native file-save
 * dialog exists in the browser sandbox, this is the standard workaround.
 * Native: no `expo-file-system`/`expo-sharing` in this project yet, so
 * there's no real file to hand off — `Share.share` with the CSV text in
 * `message` is the best available fallback (the recipient app decides how
 * to save/open it).
 */
export async function deliverCsv(filename: string, csv: string): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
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
  await Share.share({ message: csv });
}
