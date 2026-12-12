import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { interFont, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type BadgeProps = {
  label: string;
};

/** A non-interactive pill — e.g. the streak counter on "Progress". */
export function Badge({ label }: BadgeProps) {
  const theme = useTheme();

  return (
    <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
      <ThemedText type="caption" themeColor="onPrimarySoft" style={styles.text}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    height: 32,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...interFont(600),
  },
});
