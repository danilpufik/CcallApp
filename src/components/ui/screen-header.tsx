import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Spacing } from '@/constants/theme';

import { BackButton } from './back-button';

type ScreenHeaderProps = {
  title: string;
  onBack: () => void;
};

/** Fixed header row for a push screen with its own in-content chrome
 * (replaces a native-stack header + its modal "X" close button): a round
 * `BackButton` on the left, the title centered via an equal-width spacer on
 * the right (so the title text's own center, not the row's, lines up —
 * same trick as the onboarding steps' `headerSpacer`). Meant to sit above a
 * screen's `ScrollView`, not inside its scrollable content, so it stays put
 * while the content below it scrolls. */
export function ScreenHeader({ title, onBack }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <BackButton onPress={onBack} />
      <ThemedText type="subtitle" style={styles.title} numberOfLines={1}>
        {title}
      </ThemedText>
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    minHeight: Layout.minTouch,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  spacer: {
    width: Layout.minTouch,
  },
});
