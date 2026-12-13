export const FASTING_PROTOCOL_HOURS = [12, 14, 16, 18, 20] as const;
export type FastingProtocolHours = (typeof FASTING_PROTOCOL_HOURS)[number];

export interface FastingState {
  enabled: boolean;
  protocolHours: FastingProtocolHours;
  /** ISO timestamp of the current fast's start, or `null` when not fasting. */
  startedAt: string | null;
}

export const DEFAULT_FASTING_STATE: FastingState = {
  enabled: false,
  protocolHours: 16,
  startedAt: null,
};

/** Clamped at 0 — a clock change or a corrupted `startedAt` in the future
 * must never read as a negative duration. */
export function elapsedMs(startedAt: string, now: number): number {
  return Math.max(0, now - new Date(startedAt).getTime());
}

/** 0..1, clamped at the top — once the goal is passed the ring/bar stays
 * full instead of overflowing past 100%. */
export function progressRatio(elapsedMsValue: number, protocolHours: number): number {
  const totalMs = protocolHours * 60 * 60 * 1000;
  if (totalMs <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, elapsedMsValue / totalMs));
}

export function remainingMs(elapsedMsValue: number, protocolHours: number): number {
  const totalMs = protocolHours * 60 * 60 * 1000;
  return Math.max(0, totalMs - elapsedMsValue);
}

export function formatDuration(ms: number): { hours: number; minutes: number } {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60000);
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

export function isGoalReached(elapsedMsValue: number, protocolHours: number): boolean {
  return elapsedMsValue >= protocolHours * 60 * 60 * 1000;
}

function isFastingProtocolHours(value: unknown): value is FastingProtocolHours {
  return (FASTING_PROTOCOL_HOURS as readonly unknown[]).includes(value);
}

/** Invalid/missing input always falls back to `DEFAULT_FASTING_STATE` (or
 * its individual fields) rather than throwing — this reads straight from
 * AsyncStorage, which can hold anything from a previous app version. */
export function parseFastingState(raw: unknown): FastingState {
  if (typeof raw !== 'object' || raw === null) {
    return DEFAULT_FASTING_STATE;
  }
  const value = raw as Record<string, unknown>;
  const enabled = typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_FASTING_STATE.enabled;
  const protocolHours = isFastingProtocolHours(value.protocolHours) ? value.protocolHours : DEFAULT_FASTING_STATE.protocolHours;
  const parsedStart = typeof value.startedAt === 'string' ? Date.parse(value.startedAt) : NaN;
  const startedAt = Number.isNaN(parsedStart) ? null : value.startedAt as string;
  return { enabled, protocolHours, startedAt };
}
