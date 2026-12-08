import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';

type WeightEntryCardProps = {
  /** Overrides the default "Weight today" caption — e.g. when the caller
   * lets the user pick a different date to log for. */
  caption?: string;
  value: string;
  onChangeText: (value: string) => void;
  suffix: string;
  isValid: boolean;
  isPending: boolean;
  hasError: boolean;
  onSave: () => void;
  /** Rendered between the caption and the input row — a date picker, etc. */
  children?: ReactNode;
};

export function WeightEntryCard({ caption, value, onChangeText, suffix, isValid, isPending, hasError, onSave, children }: WeightEntryCardProps) {
  const { t } = useTranslation();

  return (
    <Card padded="large" style={styles.card}>
      <ThemedText type="caption" themeColor="textSecondary">
        {caption ?? t('progress.weightToday')}
      </ThemedText>
      {children}
      <View style={styles.row}>
        <View style={styles.field}>
          <NumberField value={value} onChangeText={onChangeText} suffix={suffix} keyboardType="decimal-pad" />
        </View>
        <Button variant="primary" disabled={!isValid} loading={isPending} onPress={onSave}>
          {t('common.save')}
        </Button>
      </View>
      {hasError ? (
        <ThemedText type="small" themeColor="danger">
          {t('progress.saveError')}
        </ThemedText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  field: {
    flex: 1,
  },
});
