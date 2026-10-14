import { randomUUID } from 'expo-crypto';

// Thin wrapper so call sites can `jest.mock('@/lib/uuid')` instead of
// mocking expo-crypto's native module, and so we never fall back to
// globalThis.crypto (not guaranteed present on all RN/Hermes versions).
export function generateUuid(): string {
  return randomUUID();
}
