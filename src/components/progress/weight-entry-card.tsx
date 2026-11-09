import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';

type WeightEntryCardProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  suffix: string;
  isValid: boolean;
  isPending: boolean;
  hasError: boolean;
  onSave: () => void;
};

export function WeightEntryCard({ value, onChangeText, placeholder, suffix, isValid, isPending, hasError, onSave }: WeightEntryCardProps) {
  const { t } = useTranslation();

  return (
    <Card padded="large" style={styles.card}>
      <ThemedText type="caption" themeColor="textSecondary">
        {t('progress.weightToday')}
      </ThemedText>
      <View style={styles.row}>
        <View style={styles.field}>
          <NumberField value={value} onChangeText={onChangeText} placeholder={placeholder} suffix={suffix} keyboardType="decimal-pad" />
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
