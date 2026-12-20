import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SegmentedControl } from '@/components/form/segmented-control';
import { TimeStepper } from '@/components/reminders/time-stepper';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, Chip, ScreenFadeIn, ScreenGlow, ScreenHeader, SectionHeader, Toggle } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { ensureNotificationPermission } from '@/features/reminders/reminder-permissions';
import { useReminderSettings, setReminderSettings } from '@/features/reminders/reminder-store';
import type { ReminderWeekday } from '@/features/reminders/reminder-settings';
import { syncReminders } from '@/features/reminders/reminder-scheduler';
import { useTheme } from '@/hooks/use-theme';
import { goBackOr } from '@/lib/navigation';

const WEEKDAYS: ReminderWeekday[] = [1, 2, 3, 4, 5, 6, 7];
const MEAL_KEYS = ['breakfast', 'lunch', 'dinner'] as const;

function toMinutes(time: { hour: number; minute: number }): number {
  return time.hour * 60 + time.minute;
}

export default function RemindersScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const settings = useReminderSettings();
  const [syncError, setSyncError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const isWebUnavailable = Platform.OS === 'web';

  const INTERVAL_OPTIONS: { value: '2' | '3'; label: string }[] = [
    { value: '2', label: t('reminders.every2Hours') },
    { value: '3', label: t('reminders.every3Hours') },
  ];

  async function applyChange(next: typeof settings) {
    setReminderSettings(next);
    setSyncError(null);
    try {
      await syncReminders(next, t);
    } catch {
      // A single bad item never reaches here (reminder-scheduler.ts
      // swallows per-item schedule failures) — this is for a genuine
      // list/cancel failure, which the task asks to surface softly.
      setSyncError(t('reminders.syncError'));
    }
  }

  // Shared by every section's toggle: turning a reminder ON requires
  // permission first; turning one OFF never does.
  async function handleEnabledChange(enabled: boolean, buildNext: (enabled: boolean) => typeof settings) {
    if (enabled) {
      const result = await ensureNotificationPermission();
      if (result !== 'granted') {
        if (result === 'denied') {
          setPermissionDenied(true);
        }
        return; // leave the toggle off
      }
      setPermissionDenied(false);
    }
    await applyChange(buildNext(enabled));
  }

  if (isWebUnavailable) {
    return (
      <>
        <ScreenGlow />
        <SafeAreaView style={styles.safeArea}>
          <CenteredColumn>
            <ScreenHeader title={t('reminders.title')} onBack={() => goBackOr(router)} />
            <View style={styles.content}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('reminders.webUnavailable')}
              </ThemedText>
            </View>
          </CenteredColumn>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <ScreenFadeIn>
      <CenteredColumn>
      <ScreenHeader title={t('reminders.title')} onBack={() => goBackOr(router)} />
      <ScrollView contentContainerStyle={styles.content}>
        {permissionDenied ? (
          <View style={styles.cardGap}>
            <ThemedText type="small">{t('reminders.permissionDeniedMessage')}</ThemedText>
            <Button variant="secondary" size="sm" onPress={() => Linking.openSettings()}>
              {t('reminders.openSettingsButton')}
            </Button>
          </View>
        ) : null}

        {syncError ? (
          <ThemedText type="small" themeColor="danger">
            {syncError}
          </ThemedText>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title={t('reminders.mealSectionTitle')} />
          <View>
            {MEAL_KEYS.map((meal, index) => {
              const mealSetting = settings.meals[meal];
              const mealLabel = t(`foodLog.mealTypes.${meal}`);
              return (
                <View
                  key={meal}
                  style={[styles.mealRow, index < MEAL_KEYS.length - 1 ? { borderBottomWidth: 1, borderBottomColor: theme.border } : null]}>
                  <View style={styles.mealRowTop}>
                    <ThemedText type="default" style={styles.mealName} numberOfLines={1}>
                      {mealLabel}
                    </ThemedText>
                    <Toggle
                      value={mealSetting.enabled}
                      accessibilityLabel={mealLabel}
                      onValueChange={(enabled) =>
                        handleEnabledChange(enabled, (en) => ({
                          ...settings,
                          meals: { ...settings.meals, [meal]: { ...settings.meals[meal], enabled: en } },
                        }))
                      }
                    />
                  </View>
                  <TimeStepper
                    time={mealSetting.time}
                    disabled={!mealSetting.enabled}
                    onChange={(time) => applyChange({ ...settings, meals: { ...settings.meals, [meal]: { ...settings.meals[meal], time } } })}
                  />
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('water.title')} />
          <View style={styles.cardGap}>
            <View style={styles.row}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.enabledLabel')}
              </ThemedText>
              <Toggle
                value={settings.water.enabled}
                accessibilityLabel={t('water.title')}
                onValueChange={(enabled) => handleEnabledChange(enabled, (en) => ({ ...settings, water: { ...settings.water, enabled: en } }))}
              />
            </View>
            <View style={styles.field}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.intervalLabel')}
              </ThemedText>
              <SegmentedControl
                options={INTERVAL_OPTIONS}
                value={String(settings.water.intervalHours) as '2' | '3'}
                onChange={(value) => applyChange({ ...settings, water: { ...settings.water, intervalHours: Number(value) as 2 | 3 } })}
              />
            </View>
            <View style={styles.row}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.windowFromLabel')}
              </ThemedText>
              <TimeStepper
                time={settings.water.windowStart}
                disabled={!settings.water.enabled}
                onChange={(time) => {
                  // start must stay before end (invalid pairs are reset on reload)
                  if (toMinutes(time) < toMinutes(settings.water.windowEnd)) {
                    applyChange({ ...settings, water: { ...settings.water, windowStart: time } });
                  }
                }}
              />
            </View>
            <View style={styles.row}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.windowToLabel')}
              </ThemedText>
              <TimeStepper
                time={settings.water.windowEnd}
                disabled={!settings.water.enabled}
                onChange={(time) => {
                  if (toMinutes(time) > toMinutes(settings.water.windowStart)) {
                    applyChange({ ...settings, water: { ...settings.water, windowEnd: time } });
                  }
                }}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('reminders.weighInSectionTitle')} />
          <View style={styles.cardGap}>
            <View style={styles.row}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.enabledLabel')}
              </ThemedText>
              <Toggle
                value={settings.weighIn.enabled}
                accessibilityLabel={t('reminders.weighInSectionTitle')}
                onValueChange={(enabled) => handleEnabledChange(enabled, (en) => ({ ...settings, weighIn: { ...settings.weighIn, enabled: en } }))}
              />
            </View>
            <View style={styles.field}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.weekdaysLabel')}
              </ThemedText>
              <View style={styles.weekdayRow}>
                {WEEKDAYS.map((weekday) => {
                  const selected = settings.weighIn.weekdays.includes(weekday);
                  return (
                    <Chip
                      key={weekday}
                      label={t(`reminders.weekday${weekday}`)}
                      selected={selected}
                      style={styles.weekdayChip}
                      onPress={() => {
                        // Keep at least one day: an empty list is treated as
                        // invalid when settings are read back (it would silently
                        // reset to Monday after a restart).
                        if (selected && settings.weighIn.weekdays.length === 1) {
                          return;
                        }
                        const weekdays = selected
                          ? settings.weighIn.weekdays.filter((w) => w !== weekday)
                          : [...settings.weighIn.weekdays, weekday].sort((a, b) => a - b);
                        applyChange({ ...settings, weighIn: { ...settings.weighIn, weekdays } });
                      }}
                    />
                  );
                })}
              </View>
            </View>
            <TimeStepper
              time={settings.weighIn.time}
              disabled={!settings.weighIn.enabled}
              onChange={(time) => applyChange({ ...settings, weighIn: { ...settings.weighIn, time } })}
            />
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('reminders.weeklySummarySectionTitle')} />
          <View style={styles.cardGap}>
            <View style={styles.row}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('reminders.enabledLabel')}
              </ThemedText>
              <Toggle
                value={settings.weeklySummary.enabled}
                accessibilityLabel={t('reminders.weeklySummarySectionTitle')}
                onValueChange={(enabled) =>
                  handleEnabledChange(enabled, (en) => ({ ...settings, weeklySummary: { ...settings.weeklySummary, enabled: en } }))
                }
              />
            </View>
            <TimeStepper
              time={settings.weeklySummary.time}
              disabled={!settings.weeklySummary.enabled}
              onChange={(time) => applyChange({ ...settings, weeklySummary: { ...settings.weeklySummary, time } })}
            />
          </View>
        </View>
      </ScrollView>
      </CenteredColumn>
      </ScreenFadeIn>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap + Spacing.two,
  },
  cardGap: {
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  field: {
    gap: Spacing.two,
  },
  mealRow: {
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  mealRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  mealName: {
    flex: 1,
  },
  weekdayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  weekdayChip: {
    minWidth: 44,
  },
});
