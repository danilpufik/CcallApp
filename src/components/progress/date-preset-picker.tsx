import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { Spacing } from '@/constants/theme';
import { type WeightLogDatePreset } from '@/lib/date';

type DatePresetPickerProps = {
  preset: WeightLogDatePreset;
  onPresetChange: (preset: WeightLogDatePreset) => void;
  customDateText: string;
  onCustomDateChange: (text: string) => void;
  /** Resolved date, or `null` for an unparseable/future "other" date — only
   * used to decide whether to show the custom-date error. */
  selectedDate: string | null;
};

/**
 * The "Today / Yesterday / Other date" picker shared by the weight tab and
 * the body-measurements tab on the Progress screen — the resolution logic
 * itself lives in lib/date.ts's resolveWeightLogDate (generic despite the
 * name: it has never been specific to weight).
 */
export function DatePresetPicker({ preset, onPresetChange, customDateText, onCustomDateChange, selectedDate }: DatePresetPickerProps) {
  const { t } = useTranslation();

  const DATE_PRESET_OPTIONS: { value: WeightLogDatePreset; label: string }[] = [
    { value: 'today', label: t('today.tabLabel') },
    { value: 'yesterday', label: t('today.yesterdayLabel') },
    { value: 'other', label: t('progress.otherDateOption') },
  ];

  return (
    <View style={styles.dateRow}>
      <SegmentedControl options={DATE_PRESET_OPTIONS} value={preset} onChange={onPresetChange} />
      {preset === 'other' ? (
        <AuthField
          label={t('progress.customDateLabel')}
          value={customDateText}
          onChangeText={onCustomDateChange}
          keyboardType="numbers-and-punctuation"
          error={customDateText.length > 0 && selectedDate === null ? t('progress.customDateError') : undefined}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    gap: Spacing.two,
  },
});
