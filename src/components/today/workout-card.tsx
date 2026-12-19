import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, ListRow, SectionHeader, useConfirmDialog, useUndoToast } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { summarizeWorkouts } from '@/features/workouts/workout-summary';
import { useIsWorkoutLogSyncing } from '@/features/workouts/workout-mutations';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';

type ActivityCardProps = {
  date: string;
};

/** Flat "Тренування" section on "Сьогодні" — same data/mutations as the
 * old `ActivityCard`, just without the surrounding `Card` chrome (the new
 * design keeps `Card` only for standalone forms/actions). */
export function ActivitySection({ date }: ActivityCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { data: logs, isLoading, error, fetchStatus } = useWorkoutLogs(date);
  const isSyncing = useIsWorkoutLogSyncing(userId, date);

  // A failure here (e.g. the migration hasn't been applied yet) must not
  // block the rest of "Today" — this section shows its own soft fallback,
  // same convention as WaterRow's isUnavailable.
  const isUnavailable = !!error || (fetchStatus === 'paused' && logs === undefined);

  if (isLoading) {
    return null;
  }

  if (isUnavailable) {
    return (
      <ThemedText type="caption" themeColor="textSecondary">
        {t('workouts.unavailable')}
      </ThemedText>
    );
  }

  const { burned, first, extraCount } = summarizeWorkouts(logs ?? []);

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <ThemedText type="default">{t('workouts.title')}</ThemedText>
        <ThemedText type="default" numeric>
          {burned}
          <ThemedText type="caption" themeColor="textSecondary"> {t('common.kcal')}</ThemedText>
        </ThemedText>
      </View>
      <ThemedText type="caption" themeColor="textSecondary">
        {first
          ? `${t(`workouts.activity.${first.activityKey}`, { defaultValue: first.activityKey })} · ${first.durationMin} ${t('common.min')}${
              extraCount > 0 ? ` · ${t('workouts.moreCount', { count: extraCount })}` : ''
            } · ${t('workouts.estimateNote')}`
          : t('workouts.emptyShort')}
      </ThemedText>
      {isSyncing ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {t('sync.notSynced')}
        </ThemedText>
      ) : null}
      <Button variant="soft" size="sm" fullWidth onPress={() => router.push({ pathname: '/workout-add', params: { date } })}>
        {t('workouts.addShort')}
      </Button>
    </View>
  );
}

type WorkoutListSectionProps = {
  date: string;
};

function WorkoutListRow({
  activityKey,
  durationMin,
  caloriesBurned,
  divider,
  onDelete,
}: {
  activityKey: string;
  durationMin: number;
  caloriesBurned: number;
  divider: boolean;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirmDialog();
  const activityLabel = t(`workouts.activity.${activityKey}`, { defaultValue: activityKey });

  function pressRemove() {
    confirm({
      title: t('confirm.deleteTitle', { name: activityLabel }),
      // Not confirm.deleteMessage ("This action cannot be undone") — this deletion IS undoable, via the undo toast shown right after.
      message: t('confirm.deleteUndoableMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: onDelete,
    });
  }

  return (
    <ListRow
      title={activityLabel}
      subtitle={`${durationMin} ${t('common.min')} · ${caloriesBurned} ${t('common.kcal')}`}
      divider={divider}
      right={
        <Pressable onPress={pressRemove} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.delete')}
          </ThemedText>
        </Pressable>
      }
    />
  );
}

/** Renders nothing at all when the day has no workouts — "Today" only shows
 * this section once there's something to list. */
export function WorkoutListSection({ date }: WorkoutListSectionProps) {
  const { t } = useTranslation();
  const { data: logs, deleteWorkoutLog, addWorkoutLog } = useWorkoutLogs(date);
  const { showUndo } = useUndoToast();
  const entries = logs ?? [];

  if (entries.length === 0) {
    return null;
  }

  const { burned } = summarizeWorkouts(entries);

  return (
    <>
      <SectionHeader title={t('workouts.sectionTitle')} caption={t('workouts.burnedSummary', { value: burned })} />
      {entries.map((entry, index) => (
        <WorkoutListRow
          key={entry.id}
          activityKey={entry.activity_key}
          durationMin={entry.duration_min}
          caloriesBurned={entry.calories_burned}
          divider={index < entries.length - 1}
          onDelete={() => {
            deleteWorkoutLog.mutate(entry.id);
            showUndo({
              message: t('common.deletedMessage'),
              onUndo: () =>
                addWorkoutLog.mutate({
                  activityKey: entry.activity_key,
                  durationMin: entry.duration_min,
                  caloriesBurned: entry.calories_burned,
                  weightKgUsed: entry.weight_kg_used,
                }),
            });
          }}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
