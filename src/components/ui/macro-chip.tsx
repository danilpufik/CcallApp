import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type MacroChipVariant = 'protein' | 'carbs' | 'fat';

type MacroChipProps = {
  variant: MacroChipVariant;
  /** Already-formatted text, e.g. "Б 3,6" — this component never formats
   * numbers itself (locale/decimal rules live with the caller). */
  label: string;
};

/** A small soft-background pill for a per-100g/per-portion macro value
 * ("Б 3,6") — food-search result rows. Non-interactive. */
export function MacroChip({ variant, label }: MacroChipProps) {
  const theme = useTheme();
  const background = theme[`${variant}Soft`];
  const color = theme[`on${variant.charAt(0).toUpperCase()}${variant.slice(1)}Soft` as 'onProteinSoft' | 'onCarbsSoft' | 'onFatSoft'];

  return (
    <View style={[styles.chip, { backgroundColor: background }]}>
      <ThemedText type="caption" numeric style={[styles.text, { color }]}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    alignSelf: 'flex-start',
  },
  text: {
    includeFontPadding: false,
  },
});
