// `Record<string, unknown>` rows, not typed per-table — the backup bundles
// whatever raw rows the hook fetched from several different tables, and
// this module's only job is to assemble/strip/serialize them, not to know
// each table's exact shape (the per-dataset *types* already live next to
// their own `use-*.ts` hooks).
type Row = Record<string, unknown>;

// The only columns anywhere in this schema that identify the user rather
// than describe their data — see the migrations under
// `supabase/migrations/`. None of these tables store email addresses or
// auth tokens at all, so stripping `user_id` (every log/collection table)
// and the profile row's own `id` (which IS the auth user id) is already a
// complete guarantee, not just a best-effort blocklist.
function omitUserId(row: Row): Row {
  const { user_id: _userId, ...rest } = row;
  return rest;
}

/** The profile row, minus its own id (== the auth user id) and the
 * `created_at` service timestamp — only the body/goal settings fields the
 * user actually set remain. */
function cleanProfile(profile: Row): Row {
  const { id: _id, user_id: _userId, created_at: _createdAt, ...rest } = profile;
  return rest;
}

export interface BuildBackupInput {
  /** The profile row as fetched from `profiles` (or `null` if it hasn't
   * been created yet) — cleaned internally, pass it through as-is. */
  profile: Row | null;
  /** One entry per exportable table, keyed by dataset name (e.g.
   * `'foodLogs'`) — each value the table's raw rows (as fetched, including
   * `user_id`; stripped internally). */
  datasets: Record<string, Row[]>;
  /** ISO timestamp — the caller supplies "now" so this stays pure. */
  exportedAt: string;
  appVersion: string;
}

export interface MeraBackup {
  app: 'Mera';
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  profile: Row | null;
  datasets: Record<string, Row[]>;
}

export function buildBackup({ profile, datasets, exportedAt, appVersion }: BuildBackupInput): MeraBackup {
  const cleanDatasets: Record<string, Row[]> = {};
  for (const [name, rows] of Object.entries(datasets)) {
    cleanDatasets[name] = rows.map(omitUserId);
  }
  return {
    app: 'Mera',
    schemaVersion: 1,
    appVersion,
    exportedAt,
    profile: profile ? cleanProfile(profile) : null,
    datasets: cleanDatasets,
  };
}

export function serializeBackup(backup: MeraBackup): string {
  return JSON.stringify(backup, null, 2);
}
