import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type StatRowItem = {
  key: string;
  label: string;
  /** Already-formatted value text (unit included where relevant). */
  value: string;
};

type StatRowProps = {
  items: StatRowItem[];
};

/** A few labeled values side by side, separated by thin vertical
 * dividers — "Ціль / Залишилось / ІМТ", "Цiль калорій / Вага → ціль", etc. */
export function StatRow({ items }: StatRowProps) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      {items.map((item, index) => (
        <Fragment key={item.key}>
          {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
          <View style={styles.col}>
            <ThemedText type="caption" themeColor="textSecondary">
              {item.label}
            </ThemedText>
            <ThemedText type="headline" numeric>
              {item.value}
            </ThemedText>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  col: {
    flex: 1,
    gap: Spacing.half,
  },
  divider: {
    width: 1,
    alignSelf: 'stretch',
    marginHorizontal: Spacing.three,
  },
});
