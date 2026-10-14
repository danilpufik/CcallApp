import { useSyncExternalStore } from 'react';

// A minimal, dependency-free notice store for "your change was rejected by
// the server" messages. Fed by the MutationCache's onError in query-client.ts
// once a mutation is classified 'rejected' (see mutation-errors.ts) — network
// and auth failures retry silently and never reach here. Kept outside React
// state because the originating screen may already be gone by the time a
// queued mutation finally settles (see add-food-log.tsx/settings.tsx's
// offline "don't await" path).
export interface SyncNotice {
  id: string;
  i18nKey: string;
}

type Listener = () => void;

let notices: SyncNotice[] = [];
const listeners = new Set<Listener>();
let nextId = 0;

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function pushSyncNotice(i18nKey: string): void {
  notices = [...notices, { id: String(nextId++), i18nKey }];
  emit();
}

export function dismissSyncNotice(id: string): void {
  notices = notices.filter((notice) => notice.id !== id);
  emit();
}

export function clearSyncNotices(): void {
  notices = [];
  emit();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): SyncNotice[] {
  return notices;
}

function getServerSnapshot(): SyncNotice[] {
  return [];
}

export function useSyncNotices(): SyncNotice[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
