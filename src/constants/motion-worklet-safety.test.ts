import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../..');

/**
 * Pure helper functions known to be called directly from inside a
 * Reanimated worklet body — `useAnimatedStyle`/`useAnimatedProps`/
 * `useAnimatedScrollHandler`'s own callback, or a `withTiming`/`withSpring`
 * completion callback — rather than from plain JS (a `useEffect`, a render).
 *
 * The Reanimated Babel plugin only auto-workletizes the closure passed
 * directly to those hooks; a plain imported function it calls needs its
 * own `'worklet'` directive, or calling it crashes natively on iOS/Android
 * ("Tried to synchronously call a non-worklet function on the UI thread")
 * — a crash `jest`/`expo export --platform web` can't catch, since neither
 * one runs the native UI-thread worklet runtime.
 *
 * Update this list whenever a new motion/geometry helper gains a call site
 * inside a worklet body.
 */
const WORKLET_CALLED_HELPERS = [
  { file: 'src/constants/motion.ts', name: 'resolveDuration' },
  // `ringProgress` (same file) is deliberately NOT here — every call site
  // runs in plain JS (a component's render body), feeding a `useSharedValue`
  // that the worklet later reads via `.get()`; only `computeRing` itself is
  // called from inside the `useAnimatedProps` worklet.
  { file: 'src/lib/ring-geometry.ts', name: 'computeRing' },
  { file: 'src/lib/safe-number.ts', name: 'safeNumber' },
  // `resolveStickyVisible` (scroll-hide.ts) is deliberately NOT here anymore
  // — `useStickyButtonMotion`'s `onScroll` moved off `useAnimatedScrollHandler`
  // onto a plain JS-thread handler (the worklet version crashed natively on
  // iOS), so this helper is now only ever called from plain JS.
];

function extractFunctionBody(source: string, name: string): string {
  // Matches `export function <name>(...): <ReturnType> {` through to the
  // function's own closing brace (assumed to sit alone at column 0, as
  // every one of these top-level exports is formatted) — a nested block's
  // own closing brace is indented, so it never matches this pattern.
  const match = source.match(new RegExp(`export function ${name}\\([^)]*\\)[^{]*\\{([\\s\\S]*?)\\n\\}`, 'm'));
  if (!match) {
    throw new Error(`Could not find "export function ${name}" to check — did it get renamed or restructured?`);
  }
  return match[1];
}

describe('worklet-called helpers carry a worklet directive', () => {
  it.each(WORKLET_CALLED_HELPERS)('$name ($file) is marked worklet', ({ file, name }) => {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const body = extractFunctionBody(source, name);
    expect(body).toMatch(/['"]worklet['"]/);
  });
});
