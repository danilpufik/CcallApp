import * as fs from 'fs';
import * as path from 'path';

import uk from './locales/uk.json';

type LocaleTree = { [key: string]: string | LocaleTree };

const SRC_DIR = path.resolve(__dirname, '..');
const SCAN_EXTENSIONS = ['.ts', '.tsx'];
const SKIP_DIRS = new Set(['node_modules']);

// Static i18n keys always look like `namespace.key` (contains a dot) in this
// codebase, which lets this regex-based scan skip unrelated `key: '...'` object
// literals and only match genuine translation-key-shaped string literals.
const KEY_SHAPE = /^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)+$/;

const CALL_PATTERNS: RegExp[] = [
  /\bt\(\s*'([^']+)'/g,
  /\bt\(\s*"([^"]+)"/g,
  /\bAppError\(\s*'([^']+)'/g,
  /\bAppError\(\s*"([^"]+)"/g,
  /\bkey:\s*'([^']+)'/g,
  /\bkey:\s*"([^"]+)"/g,
  // Keys held in lookup tables (e.g. KNOWN_ERRORS in auth-errors.ts) — not passed to t()/AppError() directly.
  /'(errors\.[a-zA-Z0-9.]+)'/g,
];

function listSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(fullPath));
    } else if (SCAN_EXTENSIONS.includes(path.extname(entry.name)) && !entry.name.endsWith('.test.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function resolvesInTree(tree: LocaleTree, dottedKey: string): boolean {
  const value = dottedKey.split('.').reduce<LocaleTree | string | undefined>((node, segment) => {
    if (node === undefined || typeof node === 'string') return undefined;
    return node[segment];
  }, tree);
  return typeof value === 'string';
}

describe('static i18n key usage scan', () => {
  it('every statically-quoted t(...)/AppError(...)/key: "..." literal resolves in uk.json', () => {
    const missing: string[] = [];

    for (const file of listSourceFiles(SRC_DIR)) {
      const content = fs.readFileSync(file, 'utf8');
      const relativePath = path.relative(SRC_DIR, file);

      for (const pattern of CALL_PATTERNS) {
        for (const match of content.matchAll(pattern)) {
          const key = match[1];
          if (!KEY_SHAPE.test(key)) continue; // skip non-key-shaped literals (no dot)
          if (!resolvesInTree(uk as LocaleTree, key)) {
            missing.push(`${relativePath}: "${key}"`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
