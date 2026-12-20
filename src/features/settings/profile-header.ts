export interface ProfileHeader {
  /** Always exactly one Unicode code point, upper-cased for the display
   * language — `Array.from` (not `charAt`/indexing) so a supplementary-plane
   * first character (surrogate pair) isn't split into a broken half. */
  letter: string;
  displayName: string;
}

/** Anonymous, or missing/empty email (shouldn't happen for a non-anonymous
 * session, but defended anyway) — both fall back to the guest name/letter. */
export function getProfileHeader({
  isAnonymous,
  email,
  guestName,
}: {
  isAnonymous: boolean;
  email: string | null | undefined;
  guestName: string;
}): ProfileHeader {
  const trimmedEmail = email?.trim();
  const source = isAnonymous || !trimmedEmail ? guestName : trimmedEmail;
  const letter = Array.from(source)[0] ?? '';
  return { letter: letter.toLocaleUpperCase(), displayName: source };
}
