import { Stack } from 'expo-router';

// Every screen here renders its own in-content title + a round `BackButton`
// (see FormScreen-based login/forgot-password) instead of a native header —
// same reasoning as (onboarding)/_layout.tsx: iOS 26's Liquid Glass header
// blurs rather than hides what's beneath it, so a native title bar here
// would compete with the screen's own glow/title.
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
