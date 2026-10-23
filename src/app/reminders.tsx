import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SegmentedControl } from '@/components/form/segmented-control';
import { TimeStepper } from '@/components/reminders/time-stepper';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { ensureNotificationPermission } from '@/features/reminders/reminder-permissions';
import { useReminderSettings, setReminderSettings } from '@/features/reminders/reminder-store';
import type { ReminderWeekday } from '@/features/reminders/reminder-settings';
import { syncReminders } from '@/features/reminders/reminder-scheduler';

type OnOff = 'on' | 'off';

const WEEKDAYS: ReminderWeekday[] = [1, 2, 3, 4, 5, 6, 7];
const MEAL_KEYS = ['breakfast', 'lunch', 'dinner'] as const;

function toMinutes(time: { hour: number; minute: number }): number {
  return time.hour * 60 + time.minute;
}

export default function RemindersScreen() {
  const { t } = useTranslation();
  const settings = useReminderSettings();
  const [syncError, setSyncError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const isWebUnavailable = Platform.OS === 'web';

  const ON_OFF_OPTIONS: { value: OnOff; label: string }[] = [
    { value: 'on', label: t('reminders.enabledLabel') },
    { value: 'off', label: t('reminders.disabledLabel') },
  ];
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

  // Shared by every section's on/off toggle: turning a reminder ON requires
  // permission first; turning one OFF never does.
  async function handleEnabledChange(nextOn: OnOff, buildNext: (enabled: boolean) => typeof settings) {
    const enabled = nextOn === 'on';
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

  function toOnOff(enabled: boolean): OnOff {
    return enabled ? 'on' : 'off';
  }

  if (isWebUnavailable) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: t('reminders.title') }} />
        <View style={styles.content}>
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('reminders.webUnavailable')}
            </ThemedText>
          </ThemedView>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('reminders.title') }} />
      <ScrollView contentContainerStyle={styles.content}>
        {permissionDenied ? (
          <ThemedView type="backgroundSelected" style={styles.card}>
            <ThemedText type="small">{t('reminders.permissionDeniedMessage')}</ThemedText>
            <Pressable onPress={() => Linking.openSettings()} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundElement" style={styles.button}>
                <ThemedText type="smallBold">{t('reminders.openSettingsButton')}</ThemedText>
              </ThemedView>
            </Pressable>
          </ThemedView>
        ) : null}

        {syncError ? (
          <ThemedText type="small" style={styles.error}>
            {syncError}
          </ThemedText>
        ) : null}

        <View style={styles.section}>
          <ThemedText type="subtitle">{t('reminders.mealSectionTitle')}</ThemedText>
          {MEAL_KEYS.map((meal) => {
            const mealSetting = settings.meals[meal];
            return (
              <View key={meal} style={styles.row}>
                <ThemedText type="smallBold">{t(`foodLog.mealTypes.${meal}`)}</ThemedText>
                <SegmentedControl
                  options={ON_OFF_OPTIONS}
                  value={toOnOff(mealSetting.enabled)}
                  onChange={(next) =>
                    handleEnabledChange(next, (enabled) => ({
                      ...settings,
                      meals: { ...settings.meals, [meal]: { ...settings.meals[meal], enabled } },
                    }))
                  }
                />
                <TimeStepper
                  time={mealSetting.time}
                  disabled={!mealSetting.enabled}
                  onChange={(time) =>
                    applyChange({ ...settings, meals: { ...settings.meals, [meal]: { ...settings.meals[meal], time } } })
                  }
                />
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <ThemedText type="subtitle">{t('water.title')}</ThemedText>
          <View style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('reminders.enabledLabel')}
            </ThemedText>
            <SegmentedControl
              options={ON_OFF_OPTIONS}
              value={toOnOff(settings.water.enabled)}
              onChange={(next) =>
                handleEnabledChange(next, (enabled) => ({ ...settings, water: { ...settings.water, enabled } }))
              }
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t('reminders.intervalLabel')}
          </ThemedText>
          <SegmentedControl
            options={INTERVAL_OPTIONS}
            value={String(settings.water.intervalHours) as '2' | '3'}
            onChange={(value) =>
              applyChange({ ...settings, water: { ...settings.water, intervalHours: Number(value) as 2 | 3 } })
            }
          />
          <View style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary">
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
            <ThemedText type="small" themeColor="textSecondary">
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

        <View style={styles.section}>
          <ThemedText type="subtitle">{t('reminders.weighInSectionTitle')}</ThemedText>
          <View style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('reminders.enabledLabel')}
            </ThemedText>
            <SegmentedControl
              options={ON_OFF_OPTIONS}
              value={toOnOff(settings.weighIn.enabled)}
              onChange={(next) =>
                handleEnabledChange(next, (enabled) => ({ ...settings, weighIn: { ...settings.weighIn, enabled } }))
              }
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t('reminders.weekdaysLabel')}
          </ThemedText>
          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((weekday) => {
              const selected = settings.weighIn.weekdays.includes(weekday);
              return (
                <Pressable
                  key={weekday}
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
                  style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedView type={selected ? 'backgroundSelected' : 'backgroundElement'} style={styles.weekdayChip}>
                    <ThemedText type={selected ? 'smallBold' : 'small'}>{t(`reminders.weekday${weekday}`)}</ThemedText>
                  </ThemedView>
                </Pressable>
              );
            })}
          </View>
          <TimeStepper
            time={settings.weighIn.time}
            disabled={!settings.weighIn.enabled}
            onChange={(time) => applyChange({ ...settings, weighIn: { ...settings.weighIn, time } })}
          />
        </View>

        <View style={styles.section}>
          <ThemedText type="subtitle">{t('reminders.weeklySummarySectionTitle')}</ThemedText>
          <View style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('reminders.enabledLabel')}
            </ThemedText>
            <SegmentedControl
              options={ON_OFF_OPTIONS}
              value={toOnOff(settings.weeklySummary.enabled)}
              onChange={(next) =>
                handleEnabledChange(next, (enabled) => ({
                  ...settings,
                  weeklySummary: { ...settings.weeklySummary, enabled },
                }))
              }
            />
          </View>
          <TimeStepper
            time={settings.weeklySummary.time}
            disabled={!settings.weeklySummary.enabled}
            onChange={(time) => applyChange({ ...settings, weeklySummary: { ...settings.weeklySummary, time } })}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.five,
  },
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  weekdayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  weekdayChip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  error: {
    color: '#E5484D',
  },
  pressed: {
    opacity: 0.7,
  },
});
