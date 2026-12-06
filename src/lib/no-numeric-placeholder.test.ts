import * as fs from 'fs';
import * as path from 'path';

const SRC_DIR = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules']);

// A numeric literal placeholder ("0", "25", "70.0", ...) is exactly the
// "greyed-out example" this app's inputs deliberately don't show — the
// label + suffix carry the meaning instead. Guards against it creeping
// back in on a future numeric field.
const NUMERIC_PLACEHOLDER = /placeholder\s*=\s*["']\d+(\.\d+)?["']/;

function listTsxFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listTsxFiles(fullPath));
    } else if (entry.name.endsWith('.tsx')) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('no numeric literal placeholders', () => {
  it('no src/**/*.tsx file has a placeholder="<number>" attribute', () => {
    const offenders: string[] = [];

    for (const file of listTsxFiles(SRC_DIR)) {
      const content = fs.readFileSync(file, 'utf8');
      if (NUMERIC_PLACEHOLDER.test(content)) {
        offenders.push(path.relative(SRC_DIR, file));
      }
    }

    expect(offenders).toEqual([]);
  });
});
