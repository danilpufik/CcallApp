import * as fs from 'fs';
import * as path from 'path';

const SRC_DIR = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules']);

// The two files allowed to set a bare fontWeight directly — everywhere else,
// a weight must come from `interFont(weight)` (constants/theme.ts) so the
// matching Inter fontFamily always travels with it. See the D9 stage that
// found several styles setting fontWeight alone, silently keeping whatever
// fontFamily an outer ThemedText `type` had already set.
const ALLOWED = new Set(['constants/theme.ts', 'components/themed-text-styles.ts']);

// Matches a literal weight value, not a property access like `.fontWeight`
// or a mention of the word in a comment/string.
const RAW_FONT_WEIGHT = /fontWeight\s*:\s*['"\d]/;

function listSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(fullPath));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('no raw fontWeight outside the Inter font map', () => {
  it('no src/**/*.{ts,tsx} file sets fontWeight to a literal value directly', () => {
    const offenders: string[] = [];

    for (const file of listSourceFiles(SRC_DIR)) {
      const relative = path.relative(SRC_DIR, file).split(path.sep).join('/');
      if (ALLOWED.has(relative) || relative.endsWith('.test.ts') || relative.endsWith('.test.tsx')) continue;

      const content = fs.readFileSync(file, 'utf8');
      if (RAW_FONT_WEIGHT.test(content)) {
        offenders.push(relative);
      }
    }

    expect(offenders).toEqual([]);
  });
});
