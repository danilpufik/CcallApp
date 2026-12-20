import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ListRow, PressableScale, SectionHeader, useConfirmDialog, useUndoToast } from '@/components/ui';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { summarizeWorkouts } from '@/features/workouts/workout-summary';
import { useIsWorkoutLogSyncing } from '@/features/workouts/workout-mutations';
import { useWorkoutLogs } from '@/features/workouts/use-workout-logs';
import { useTheme } from '@/hooks/use-theme';

const ICON_TILE_SIZE = 34;
const ICON_GLYPH_SIZE = 18;
const ADD_BUTTON_SIZE = 44;
const MAX_FONT_SCALE = 1.2;

type ActivityCardProps = {
  date: string;
};

/** Compact one-row "Активність" card on "Сьогодні" — same data/mutations as
 * before, just a single hairline-card row instead of the old stacked
 * title/subtitle/button layout. */
export function ActivitySection({ date }: ActivityCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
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
  const subtitle = isSyncing
    ? t('sync.notSynced')
    : first
      ? `${t(`workouts.activity.${first.activityKey}`, { defaultValue: first.activityKey })} · ${first.durationMin} ${t('common.min')}${
          extraCount > 0 ? ` · ${t('workouts.moreCount', { count: extraCount })}` : ''
        } · ${t('workouts.estimateNote')}`
      : t('workouts.emptyShort');

  return (
    <ThemedView type="backgroundElement" style={[styles.card, { borderColor: theme.border }]}>
      <View style={[styles.iconTile, { backgroundColor: theme.fatSoft }]}>
        <SymbolView name={{ ios: 'bolt', android: 'bolt', web: 'bolt' }} size={ICON_GLYPH_SIZE} tintColor={theme.onFatSoft} />
      </View>
      <View style={styles.center}>
        <ThemedText style={styles.title} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t('workouts.title')}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {subtitle}
        </ThemedText>
      </View>
      <ThemedText numeric numberOfLines={1} style={styles.burnedNumber} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {burned}
        <ThemedText type="caption" themeColor="textSecondary">
          {` ${t('common.kcal')}`}
        </ThemedText>
      </ThemedText>
      <PressableScale
        onPress={() => router.push({ pathname: '/workout-add', params: { date } })}
        accessibilityRole="button"
        accessibilityLabel={t('workouts.addTitle')}
        style={[styles.addButton, { backgroundColor: theme.primarySoft }]}>
        <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={20} tintColor={theme.onPrimarySoft} />
      </PressableScale>
    </ThemedView>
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: Layout.cardPadding,
  },
  iconTile: {
    width: ICON_TILE_SIZE,
    height: ICON_TILE_SIZE,
    flexShrink: 0,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    ...interFont(600),
  },
  burnedNumber: {
    flexShrink: 0,
    fontSize: 17,
    lineHeight: 22,
    ...interFont(600),
  },
  addButton: {
    width: ADD_BUTTON_SIZE,
    height: ADD_BUTTON_SIZE,
    flexShrink: 0,
    borderRadius: ADD_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
