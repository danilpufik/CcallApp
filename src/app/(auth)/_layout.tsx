import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ title: 'Вхід' }} />
      <Stack.Screen name="forgot-password" options={{ title: 'Відновити пароль' }} />
    </Stack>
  );
}
