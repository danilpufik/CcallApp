import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Layout } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';

type BackButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
};

/** Round, filled chevron button — the back-navigation affordance in the
 * Login / Onboarding headers (replaces a bottom text "Назад" button there). */
export function BackButton({ onPress, accessibilityLabel }: BackButtonProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? t('common.back')}
      style={({ pressed }) => [styles.button, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
      <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={20} tintColor={theme.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    borderRadius: Layout.minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});
