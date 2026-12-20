import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DatePresetPicker } from '@/components/progress/date-preset-picker';
import { WeightEntryCard } from '@/components/progress/weight-entry-card';
import { FormScreen, ScreenHeader, Skeleton } from '@/components/ui';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { formatDisplayDate, getLocalDateString, resolveWeightLogDate, type WeightLogDatePreset } from '@/lib/date';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/navigation';
import { parseWeightKg } from '@/lib/parsers';
import { kgToLb, lbToKg } from '@/lib/units';

function formatWeightText(kg: number, isImperial: boolean): string {
  return (isImperial ? kgToLb(kg) : kg).toFixed(1);
}

/** Push screen for logging a weight entry — split out of "Прогрес" (D35) so
 * the weight tab isn't dominated by a half-screen-tall form. All the
 * date-picking/parsing/seeding logic here is unchanged from what used to
 * live inline in explore.tsx. */
export default function LogWeightScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const { data: weightLogs, isLoading: logsLoading, addOrUpdateWeightLog } = useWeightLogs(90);

  const isImperial = profileQuery.data?.units_preference === 'imperial';
  const unit = isImperial ? 'lb' : t('common.kg');
  const today = getLocalDateString();
  const isLoading = profileQuery.isLoading || logsLoading;

  const [datePreset, setDatePreset] = useState<WeightLogDatePreset>('today');
  const [customDateText, setCustomDateText] = useState('');
  const selectedDate = resolveWeightLogDate(datePreset, customDateText, today);
  const selectedEntry = selectedDate !== null ? weightLogs?.find((log) => log.date === selectedDate) ?? null : null;

  const [weightText, setWeightText] = useState('');
  const [syncedForDate, setSyncedForDate] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  // Seed the field from the server whenever the selected date changes
  // (including the very first time, since `syncedForDate` starts null),
  // without an Effect — see explore.tsx's prior copy of this comment for
  // the full "why during render, why gated on isLoading" rationale.
  if (!isLoading && selectedDate !== null && selectedDate !== syncedForDate) {
    setSyncedForDate(selectedDate);
    setWeightText(selectedEntry ? formatWeightText(selectedEntry.weight_kg, isImperial) : '');
  }

  const parsedWeight = parseWeightKg(weightText);
  const isValid = parsedWeight !== null && selectedDate !== null;
  const entryCaption =
    datePreset === 'today' ? t('progress.weightToday') : t('progress.weightForDate', { date: formatDisplayDate(selectedDate ?? today, t) });

  function handleSave() {
    if (parsedWeight === null || selectedDate === null) {
      return;
    }
    const weightKg = isImperial ? lbToKg(parsedWeight) : parsedWeight;
    setSaveFailed(false);
    try {
      // Queued the same way whether online or offline (see
      // registerWeightLogMutationDefaults) — navigating away right after
      // calling `mutate`, not after it resolves, keeps this screen from
      // hanging while offline/retrying.
      addOrUpdateWeightLog.mutate(weightKg, selectedDate);
    } catch {
      setSaveFailed(true);
      return;
    }
    haptic.success();
    goBackOr(router);
  }

  return (
    <FormScreen header={<ScreenHeader title={t('progress.logWeightTitle')} onBack={() => goBackOr(router)} />}>
      {isLoading ? (
        <Skeleton height={180} />
      ) : (
        <WeightEntryCard
          caption={entryCaption}
          value={weightText}
          onChangeText={setWeightText}
          suffix={unit}
          isValid={isValid}
          isPending={addOrUpdateWeightLog.isPending}
          hasError={saveFailed || !!addOrUpdateWeightLog.error}
          onSave={handleSave}>
          <DatePresetPicker
            preset={datePreset}
            onPresetChange={setDatePreset}
            customDateText={customDateText}
            onCustomDateChange={setCustomDateText}
            selectedDate={selectedDate}
          />
        </WeightEntryCard>
      )}
    </FormScreen>
  );
}
