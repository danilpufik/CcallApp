import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import type { TFunction } from 'i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgressTrack } from '@/components/today/progress-bar';
import { computeProgressRatio } from '@/components/today/progress-ratio';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, Checkbox, Chip, DashedNote, ScreenGlow, useConfirmDialog } from '@/components/ui';
import { Duration, staggerDelay } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { isValidPlanDate } from '@/features/meal-plan/plan-form';
import { formatRangeLabel, getWeekStart, weekDates } from '@/features/meal-plan/week';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { useRecipes } from '@/features/recipes/use-recipes';
import { buildShoppingList, type ShoppingItem } from '@/features/shopping-list/aggregate';
import { loadChecked, saveChecked } from '@/features/shopping-list/checked-store';
import { formatAmount } from '@/features/shopping-list/format-amount';
import { buildShareText } from '@/features/shopping-list/share-text';
import { useListFirstReveal } from '@/hooks/use-list-first-reveal';
import { useTheme } from '@/hooks/use-theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { goBackOr } from '@/lib/navigation';
import { asString } from '@/lib/parsers';

const COPIED_MESSAGE_MS = 2000;

function weekdayOf(dateString: string): number {
  const [year, month, day] = dateString.split('-').map(Number);
  const jsWeekday = new Date(year!, month! - 1, day).getDay(); // 0=Sun..6=Sat
  return jsWeekday === 0 ? 7 : jsWeekday; // 1=Mon..7=Sun, matches week.ts
}

function ShoppingItemRow({
  item,
  checked,
  onToggle,
  divider,
  t,
}: {
  item: ShoppingItem;
  checked: boolean;
  onToggle: () => void;
  divider: boolean;
  t: TFunction;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const wasChecked = useRef(checked);
  const fade = useSharedValue(1);

  useEffect(() => {
    if (checked !== wasChecked.current && !reduceMotion) {
      fade.set(withSequence(withTiming(0.4, { duration: Duration.base / 2 }), withTiming(1, { duration: Duration.base / 2 })));
    }
    wasChecked.current = checked;
  }, [checked, reduceMotion, fade]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={item.name}
      style={({ pressed }) => pressed && styles.pressed}>
      <Animated.View style={[styles.itemRow, divider ? { borderBottomWidth: 1, borderBottomColor: theme.border } : null, fadeStyle]}>
        <Checkbox checked={checked} />
        <ThemedText
          type="default"
          themeColor={checked ? 'textSecondary' : 'text'}
          style={[styles.itemName, checked && styles.itemNameChecked]}
          numberOfLines={1}>
          {item.name}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numeric>
          {formatAmount(item, t)}
        </ThemedText>
      </Animated.View>
    </Pressable>
  );
}

export default function ShoppingListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const params = useLocalSearchParams<{ weekStart?: string }>();
  const { confirm } = useConfirmDialog();

  // The param is never trusted as-is: an invalid/missing value falls back
  // to the current week, and any valid-but-not-a-Monday date is normalized
  // via getWeekStart (same rule meal-plan.tsx itself enforces on its own state).
  const rawWeekStart = asString(params.weekStart);
  const weekStart = getWeekStart(rawWeekStart && isValidPlanDate(rawWeekStart) ? rawWeekStart : getLocalDateString());
  const dates = useMemo(() => weekDates(weekStart), [weekStart]);
  const weekEnd = dates[6]!;

  const [selectedDates, setSelectedDates] = useState<Set<string>>(() => new Set(dates));
  const [checkedKeys, setCheckedKeys] = useState<Set<string> | null>(null); // null = not loaded yet
  const [copiedVisible, setCopiedVisible] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recipesQuery = useRecipes();
  const planQuery = useMealPlan(weekStart);

  useEffect(() => {
    let cancelled = false;
    loadChecked(userId, weekStart).then((keys) => {
      if (!cancelled) {
        // `prev ?? ...`: if the user already tapped an item before the stored
        // marks finished loading, keep their in-memory state instead of
        // overwriting it with the (older) stored snapshot.
        setCheckedKeys((prev) => prev ?? new Set(keys));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, weekStart]);

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) {
        clearTimeout(copiedTimeoutRef.current);
      }
    };
  }, []);

  const recipesById = useMemo(() => new Map((recipesQuery.data ?? []).map((recipe) => [recipe.id, recipe])), [recipesQuery.data]);

  const { items, skippedEntries } = useMemo(
    () => buildShoppingList(planQuery.data ?? [], recipesById, selectedDates),
    [planQuery.data, recipesById, selectedDates]
  );

  const checkedSet = checkedKeys ?? new Set<string>();
  const uncheckedItems = items.filter((item) => !checkedSet.has(item.key));
  const checkedItems = items.filter((item) => checkedSet.has(item.key));
  const orderedItems = [...uncheckedItems, ...checkedItems];
  const checkedRatio = computeProgressRatio(checkedItems.length, items.length);
  const revealItems = useListFirstReveal(orderedItems.length);
  const reduceMotion = useReducedMotion();

  function toggleItem(key: string) {
    const next = new Set(checkedSet);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    setCheckedKeys(next);
    saveChecked(userId, weekStart, Array.from(next));
  }

  function performReset() {
    setCheckedKeys(new Set());
    saveChecked(userId, weekStart, []);
  }

  function pressReset() {
    confirm({
      title: t('shoppingList.resetButton'),
      message: t('shoppingList.resetConfirmMessage'),
      confirmLabel: t('shoppingList.resetButton'),
      onConfirm: performReset,
    });
  }

  function toggleDate(date: string) {
    setSelectedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) {
        next.delete(date);
      } else {
        next.add(date);
      }
      return next;
    });
  }

  const shareText = buildShareText({
    title: t('shoppingList.shareTitle', { range: formatRangeLabel(weekStart, weekEnd) }),
    items,
    checked: checkedSet,
    formatAmount: (item) => formatAmount(item, t as never),
  });

  async function handleShare() {
    if (!shareText) {
      return;
    }
    try {
      await Share.share({ message: shareText });
      return;
    } catch {
      // Falls through to the clipboard fallback below — Share.share isn't
      // reliably implemented on web (react-native-web).
    }
    try {
      const clipboard = (globalThis as { navigator?: { clipboard?: { writeText?: (text: string) => Promise<void> } } }).navigator?.clipboard;
      if (clipboard?.writeText) {
        await clipboard.writeText(shareText);
        setCopiedVisible(true);
        if (copiedTimeoutRef.current) {
          clearTimeout(copiedTimeoutRef.current);
        }
        copiedTimeoutRef.current = setTimeout(() => setCopiedVisible(false), COPIED_MESSAGE_MS);
      }
      // No clipboard API available either — silently do nothing, never crash.
    } catch {
      // Same: never crash the screen over a share/copy failure.
    }
  }

  const isPausedNoCache =
    (recipesQuery.isPending && recipesQuery.fetchStatus === 'paused') || (planQuery.isPending && planQuery.fetchStatus === 'paused');
  const isLoading = recipesQuery.isPending || planQuery.isPending;
  const loadError = recipesQuery.error ?? planQuery.error;

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('shoppingList.title') }} />
      <CenteredColumn>
      <View style={styles.header}>
        <ThemedText type="headline">{formatRangeLabel(weekStart, weekEnd)}</ThemedText>
        <View style={styles.dayChipsRow}>
          {dates.map((date) => (
            <Chip key={date} label={t(`reminders.weekday${weekdayOf(date)}`)} selected={selectedDates.has(date)} onPress={() => toggleDate(date)} style={styles.dayChip} />
          ))}
        </View>
      </View>

      {isPausedNoCache ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('offline.noCachedData')}
        </ThemedText>
      ) : isLoading ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('common.loading')}
        </ThemedText>
      ) : loadError ? (
        <ThemedText type="small" themeColor="danger" style={styles.centerText}>
          {loadError instanceof AppError ? t(loadError.i18nKey) : t('common.loadError')}
        </ThemedText>
      ) : selectedDates.size === 0 ? (
        <View style={styles.emptyState}>
          <DashedNote label={t('shoppingList.noDaysSelectedMessage')} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyState}>
          <DashedNote label={t('shoppingList.emptyPlanMessage')} />
          <Button variant="secondary" fullWidth onPress={() => goBackOr(router)}>
            {t('shoppingList.backToPlanButton')}
          </Button>
        </View>
      ) : (
        <>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.listContent}>
            <View style={styles.summaryRow}>
              <ThemedText type="caption" themeColor="textSecondary" numeric>
                {t('shoppingList.checkedCountLabel', { checked: checkedItems.length, total: items.length })}
              </ThemedText>
              {skippedEntries ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  {t('shoppingList.skippedEntriesNotice')}
                </ThemedText>
              ) : null}
            </View>
            <ProgressTrack widthPercent={checkedRatio.widthPercent} color={theme.primary} thickness="thin" />

            <View>
              {orderedItems.map((item, index) => (
                <Animated.View
                  key={item.key}
                  entering={
                    revealItems
                      ? FadeInDown.duration(Duration.slow).delay(staggerDelay(index, reduceMotion)).reduceMotion(ReduceMotion.System)
                      : undefined
                  }
                  layout={LinearTransition.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
                  <ShoppingItemRow
                    item={item}
                    checked={checkedSet.has(item.key)}
                    onToggle={() => toggleItem(item.key)}
                    divider={index < orderedItems.length - 1}
                    t={t}
                  />
                </Animated.View>
              ))}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            {copiedVisible ? (
              <Animated.View
                entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                <ThemedText type="caption" themeColor="textSecondary" style={styles.centerText}>
                  {t('shoppingList.copiedMessage')}
                </ThemedText>
              </Animated.View>
            ) : null}
            <View style={styles.footerButtons}>
              <Button variant="primary" disabled={!shareText} onPress={handleShare} style={styles.footerButton}>
                {t('shoppingList.shareButton')}
              </Button>
              <Button variant="secondary" onPress={pressReset} style={styles.footerButton}>
                {t('shoppingList.resetButton')}
              </Button>
            </View>
          </View>
        </>
      )}
      </CenteredColumn>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Layout.screenPadding,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  dayChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayChip: {
    flex: 1,
    paddingHorizontal: 0,
  },
  scroll: {
    flex: 1,
  },
  listContent: {
    padding: Layout.screenPadding,
    gap: Spacing.two,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  itemName: {
    flex: 1,
  },
  itemNameChecked: {
    textDecorationLine: 'line-through',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Layout.screenPadding,
  },
  footer: {
    padding: Layout.screenPadding,
    gap: Spacing.two,
  },
  footerButtons: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  footerButton: {
    flex: 1,
  },
  centerText: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
