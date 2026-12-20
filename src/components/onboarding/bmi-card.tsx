import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { calculateBmi, getBmiCategory } from '@/lib/bmi';
import { formatDecimal } from '@/lib/format-number';

type BmiCardProps = {
  weightKg: number | null;
  heightCm: number | null;
  age: number | null;
  language: string;
};

/** Live BMI preview on onboarding step 1 — same `calculateBmi`/
 * `getBmiCategory` and under-18-hides-the-category-chip rule as
 * `explore.tsx`'s weight-hero card, just fed from the in-progress
 * onboarding fields instead of a saved profile. `null` while either input
 * is missing/invalid (never shows a stale or garbage BMI). */
export function BmiCard({ weightKg, heightCm, age, language }: BmiCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (weightKg === null || heightCm === null || weightKg <= 0 || heightCm <= 0) {
    return null;
  }

  const bmi = calculateBmi(weightKg, heightCm);
  const showCategory = (age ?? 0) >= 18;

  return (
    <Card padded="large" style={styles.row}>
      <View>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('bmi.title')}
        </ThemedText>
        <ThemedText type="headline" numeric style={styles.value}>
          {formatDecimal(bmi, language, 1)}
        </ThemedText>
      </View>
      {showCategory ? (
        <View style={[styles.chip, { backgroundColor: theme.primarySoft }]} accessibilityHint={t('bmi.note')}>
          <ThemedText type="caption" style={{ color: theme.onPrimarySoft }}>
            {t(`bmi.${getBmiCategory(bmi)}`)}
          </ThemedText>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: {
    fontSize: 22,
  },
  chip: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
});
