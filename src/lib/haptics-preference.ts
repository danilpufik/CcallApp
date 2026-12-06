/**
 * Default ON (haptics are a nice-to-have most people want) — only an
 * EXPLICIT `false` (boolean, as it's stored, or the string `'false'`, in
 * case something upstream ever serialized it oddly) turns it off. Anything
 * else — missing, garbage, a stray string — stays on rather than silently
 * disabling feedback.
 */
export function parseHapticsEnabled(raw: unknown): boolean {
  return raw !== false && raw !== 'false';
}
