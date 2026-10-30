import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useIsWorkoutLogSyncing } from '@/features/workouts/workout-mutations';
import { totalBurned } from '@/features/workouts/workout-types';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { useConfirmAction } from '@/hooks/use-confirm-action';

type WorkoutCardProps = {
  date: string;
};

function WorkoutRow({
  activityKey,
  durationMin,
  caloriesBurned,
  onDelete,
}: {
  activityKey: string;
  durationMin: number;
  caloriesBurned: number;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const { armed, press: pressRemove } = useConfirmAction(onDelete);

  return (
    <View style={styles.row}>
      <View style={styles.rowInfo}>
        {/* An activity_key no longer in the catalog (an old/removed entry)
            falls back to showing the raw key rather than crashing — see
            activities.ts's getActivityOrDefault for the matching calorie-
            estimate-time fallback. */}
        <ThemedText type="small">{t(`workouts.activity.${activityKey}`, { defaultValue: activityKey })}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {durationMin} {t('common.min')} · {caloriesBurned} {t('common.kcal')}
        </ThemedText>
      </View>
      <Pressable onPress={pressRemove} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
        <ThemedText type="small" style={armed ? styles.confirmText : undefined}>
          {armed ? t('settings.confirm') : t('common.delete')}
        </ThemedText>
      </Pressable>
    </View>
  );
}

export function WorkoutCard({ date }: WorkoutCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { data: logs, isLoading, error, fetchStatus, deleteWorkoutLog } = useWorkoutLogs(date);
  const isSyncing = useIsWorkoutLogSyncing(userId, date);

  // A failure here (e.g. the migration hasn't been applied yet) must not
  // block the rest of "Today" — this card shows its own soft fallback,
  // same convention as WaterCard's isUnavailable.
  const isUnavailable = !!error || (fetchStatus === 'paused' && logs === undefined);

  if (isLoading) {
    return null;
  }

  if (isUnavailable) {
    return (
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('workouts.unavailable')}
        </ThemedText>
      </ThemedView>
    );
  }

  const entries = logs ?? [];
  const burned = totalBurned(entries);

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="subtitle">{t('workouts.title')}</ThemedText>
        {burned > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('workouts.burnedSummary', { value: burned })} · {t('workouts.estimateNote')}
          </ThemedText>
        ) : null}
        {isSyncing ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('sync.notSynced')}
          </ThemedText>
        ) : null}
      </View>

      {entries.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('workouts.emptyMessage')}
        </ThemedText>
      ) : (
        <View style={styles.list}>
          {entries.map((entry) => (
            <WorkoutRow
              key={entry.id}
              activityKey={entry.activity_key}
              durationMin={entry.duration_min}
              caloriesBurned={entry.calories_burned}
              onDelete={() => deleteWorkoutLog.mutate(entry.id)}
            />
          ))}
        </View>
      )}

      <Pressable
        onPress={() => router.push({ pathname: '/workout-add', params: { date } })}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundSelected" style={styles.addButton}>
          <ThemedText type="smallBold">{t('workouts.addButton')}</ThemedText>
        </ThemedView>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.half,
  },
  list: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  rowInfo: {
    gap: Spacing.half,
  },
  addButton: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  confirmText: {
    color: '#E5484D',
  },
  pressed: {
    opacity: 0.7,
  },
});
