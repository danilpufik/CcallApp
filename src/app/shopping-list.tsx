import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import type { TFunction } from 'i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { isValidPlanDate } from '@/features/meal-plan/plan-form';
import { formatRangeLabel, getWeekStart, weekDates } from '@/features/meal-plan/week';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { useRecipes } from '@/features/recipes/use-recipes';
import { buildShoppingList, type ShoppingItem } from '@/features/shopping-list/aggregate';
import { loadChecked, saveChecked } from '@/features/shopping-list/checked-store';
import { formatAmount } from '@/features/shopping-list/format-amount';
import { buildShareText } from '@/features/shopping-list/share-text';
import { useConfirmAction } from '@/hooks/use-confirm-action';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { asString } from '@/lib/parsers';

const COPIED_MESSAGE_MS = 2000;

function weekdayOf(dateString: string): number {
  const [year, month, day] = dateString.split('-').map(Number);
  const jsWeekday = new Date(year!, month! - 1, day).getDay(); // 0=Sun..6=Sat
  return jsWeekday === 0 ? 7 : jsWeekday; // 1=Mon..7=Sun, matches week.ts
}

function ShoppingItemRow({ item, checked, onToggle, t }: { item: ShoppingItem; checked: boolean; onToggle: () => void; t: TFunction }) {
  return (
    <Pressable onPress={onToggle} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.itemRow}>
        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>{checked ? <ThemedText type="small">✓</ThemedText> : null}</View>
        <ThemedText type={checked ? 'small' : 'smallBold'} themeColor={checked ? 'textSecondary' : 'text'} style={[styles.itemName, checked && styles.itemNameChecked]}>
          {item.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatAmount(item, t)}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export default function ShoppingListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const params = useLocalSearchParams<{ weekStart?: string }>();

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

  const { armed: resetArmed, press: pressReset } = useConfirmAction(performReset);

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
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('shoppingList.title') }} />
      <View style={styles.header}>
        <ThemedText type="smallBold">{formatRangeLabel(weekStart, weekEnd)}</ThemedText>
        <View style={styles.dayChipsRow}>
          {dates.map((date) => {
            const selected = selectedDates.has(date);
            return (
              <Pressable key={date} onPress={() => toggleDate(date)} hitSlop={4} style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type={selected ? 'backgroundSelected' : 'backgroundElement'} style={[styles.dayChip, !selected && styles.dayChipOff]}>
                  <ThemedText type={selected ? 'smallBold' : 'small'} themeColor={selected ? 'text' : 'textSecondary'}>
                    {t(`reminders.weekday${weekdayOf(date)}`)}
                  </ThemedText>
                </ThemedView>
              </Pressable>
            );
          })}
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
        <ThemedText type="small" style={styles.error}>
          {loadError instanceof AppError ? t(loadError.i18nKey) : t('common.loadError')}
        </ThemedText>
      ) : selectedDates.size === 0 ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('shoppingList.noDaysSelectedMessage')}
        </ThemedText>
      ) : items.length === 0 ? (
        <View style={styles.emptyState}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {t('shoppingList.emptyPlanMessage')}
          </ThemedText>
          <Pressable onPress={() => router.back()} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundElement" style={styles.button}>
              <ThemedText type="smallBold">{t('shoppingList.backToPlanButton')}</ThemedText>
            </ThemedView>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.summaryRow}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('shoppingList.checkedCountLabel', { checked: checkedItems.length, total: items.length })}
            </ThemedText>
            {skippedEntries ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t('shoppingList.skippedEntriesNotice')}
              </ThemedText>
            ) : null}
          </View>

          <FlatList
            data={orderedItems}
            keyExtractor={(item) => item.key}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => <ShoppingItemRow item={item} checked={checkedSet.has(item.key)} onToggle={() => toggleItem(item.key)} t={t} />}
          />

          <View style={styles.footer}>
            {copiedVisible ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('shoppingList.copiedMessage')}
              </ThemedText>
            ) : null}
            <Pressable onPress={handleShare} disabled={!shareText} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type={shareText ? 'backgroundSelected' : 'backgroundElement'} style={[styles.button, !shareText && styles.disabled]}>
                <ThemedText type="smallBold">{t('shoppingList.shareButton')}</ThemedText>
              </ThemedView>
            </Pressable>
            <Pressable onPress={pressReset} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundElement" style={styles.button}>
                <ThemedText type="smallBold" style={resetArmed ? styles.confirmText : undefined}>
                  {resetArmed ? t('settings.confirm') : t('shoppingList.resetButton')}
                </ThemedText>
              </ThemedView>
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  dayChipsRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  dayChip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    minWidth: Spacing.six,
    alignItems: 'center',
  },
  dayChipOff: {
    opacity: 0.5,
  },
  summaryRow: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    gap: Spacing.half,
  },
  list: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: Spacing.one,
    borderWidth: 1.5,
    borderColor: '#888888',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: '#208AEF',
  },
  itemName: {
    flex: 1,
  },
  itemNameChecked: {
    textDecorationLine: 'line-through',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.four,
    alignItems: 'center',
  },
  button: {
    flex: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  centerText: {
    textAlign: 'center',
  },
  error: {
    color: '#E5484D',
  },
  confirmText: {
    color: '#E5484D',
  },
  pressed: {
    opacity: 0.7,
  },
});
