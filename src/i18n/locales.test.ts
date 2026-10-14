import cs from './locales/cs.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
// Named `itLocale`, not `it` — a module-scoped `it` would shadow Jest's global
// `it()`/`it.each()` test function for the rest of this file.
import itLocale from './locales/it.json';
import nl from './locales/nl.json';
import pl from './locales/pl.json';
import pt from './locales/pt.json';
import tr from './locales/tr.json';
import uk from './locales/uk.json';

type LocaleTree = { [key: string]: string | LocaleTree };

const LOCALES: Record<string, LocaleTree> = { uk, en, es, de, fr, pl, pt, it: itLocale, tr, nl, cs };
const NON_UK_LOCALES: Record<string, LocaleTree> = { en, es, de, fr, pl, pt, it: itLocale, tr, nl, cs };

const CYRILLIC_PATTERN = /[а-яіїєґА-ЯІЇЄҐ]/;
const PLACEHOLDER_PATTERN = /\{\{(.*?)\}\}/g;

function collectLeafPaths(tree: LocaleTree, prefix = ''): string[] {
  const paths: string[] = [];
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      paths.push(path);
    } else {
      paths.push(...collectLeafPaths(value, path));
    }
  }
  return paths;
}

function getAtPath(tree: LocaleTree, path: string): string {
  const value = path.split('.').reduce<LocaleTree | string>((node, segment) => {
    if (typeof node === 'string') {
      throw new Error(`Path ${path} descends into a string value at "${segment}"`);
    }
    return node[segment];
  }, tree);
  if (typeof value !== 'string') {
    throw new Error(`Path ${path} did not resolve to a string`);
  }
  return value;
}

function extractPlaceholders(value: string): Set<string> {
  const names = new Set<string>();
  for (const match of value.matchAll(PLACEHOLDER_PATTERN)) {
    names.add(match[1]);
  }
  return names;
}

const ukPaths = collectLeafPaths(uk).sort();

describe('locale key parity', () => {
  it.each(Object.entries(LOCALES))('%s has exactly the same leaf keys as uk.json', (_lang, tree) => {
    expect(collectLeafPaths(tree).sort()).toEqual(ukPaths);
  });
});

describe('locale placeholder parity', () => {
  it('every key has the same set of {{placeholders}} in every language', () => {
    const mismatches: string[] = [];

    for (const path of ukPaths) {
      const ukPlaceholders = extractPlaceholders(getAtPath(uk, path));
      for (const [lang, tree] of Object.entries(LOCALES)) {
        const placeholders = extractPlaceholders(getAtPath(tree, path));
        const same =
          placeholders.size === ukPlaceholders.size && [...ukPlaceholders].every((p) => placeholders.has(p));
        if (!same) {
          mismatches.push(
            `${lang}:${path} has {${[...placeholders].join(', ')}}, expected {${[...ukPlaceholders].join(', ')}}`
          );
        }
      }
    }

    expect(mismatches).toEqual([]);
  });
});

describe('locale content sanity', () => {
  it('no value in any non-Ukrainian file contains Cyrillic characters', () => {
    const offenders: string[] = [];

    for (const [lang, tree] of Object.entries(NON_UK_LOCALES)) {
      for (const path of ukPaths) {
        const value = getAtPath(tree, path);
        if (CYRILLIC_PATTERN.test(value)) {
          offenders.push(`${lang}:${path} = "${value}"`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('no value in any of the 11 files is empty', () => {
    const offenders: string[] = [];

    for (const [lang, tree] of Object.entries(LOCALES)) {
      for (const path of ukPaths) {
        const value = getAtPath(tree, path);
        if (value.trim().length === 0) {
          offenders.push(`${lang}:${path}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
