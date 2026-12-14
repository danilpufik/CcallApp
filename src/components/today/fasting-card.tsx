import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ProgressTrack } from '@/components/today/progress-bar';
import { Button, Card, useUndoToast } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { elapsedMs, formatDuration, isGoalReached, progressRatio, remainingMs } from '@/features/fasting/fasting';
import { endFast, resumeFast, startFast, useFastingState } from '@/features/fasting/fasting-store';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

// Only the minute changes visibly on this clock, so a minute-aligned tick is
// enough — no need for a faster interval that would just re-render for
// nothing in between.
const TICK_MS = 60 * 1000;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function FastingCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showUndo } = useUndoToast();
  const fastingState = useFastingState();
  const [now, setNow] = useState(() => Date.now());
  const isFasting = fastingState.startedAt !== null;

  useEffect(() => {
    if (!isFasting) {
      return;
    }
    // Only ever corrected in response to an external event — the interval
    // tick, or the app returning to the foreground (timers are suspended in
    // the background, so without this the clock would show the old value
    // for up to a minute after coming back). Elapsed time naturally starts
    // near 0 the moment a fast starts, so there's no separate "refresh
    // immediately" call needed here — that would set state synchronously
    // within the effect body, which React flags as an anti-pattern.
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        setNow(Date.now());
      }
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [isFasting]);

  const elapsed = isFasting ? elapsedMs(fastingState.startedAt!, now) : 0;
  const ratio = progressRatio(elapsed, fastingState.protocolHours);
  const goalReached = isFasting && isGoalReached(elapsed, fastingState.protocolHours);
  const elapsedDuration = formatDuration(elapsed);
  const remainingDuration = formatDuration(remainingMs(elapsed, fastingState.protocolHours));
  const timeLabel = `${pad2(elapsedDuration.hours)}:${pad2(elapsedDuration.minutes)}`;

  function handleStart() {
    haptic.success();
    startFast();
  }

  function handleEnd() {
    const previousStartedAt = fastingState.startedAt;
    haptic.success();
    endFast();
    if (previousStartedAt) {
      showUndo({
        message: t('fasting.endedMessage'),
        onUndo: () => resumeFast(previousStartedAt),
      });
    }
  }

  const accessibilityLabel = t('fasting.progressAccessibilityLabel', {
    hours: elapsedDuration.hours,
    minutes: elapsedDuration.minutes,
    protocolHours: fastingState.protocolHours,
  });

  return (
    <Card padded="large" style={styles.card}>
      <ThemedText type="caption" themeColor="textSecondary">
        {t('fasting.cardTitle', { protocolHours: fastingState.protocolHours })}
      </ThemedText>

      <ThemedText type="display" numeric style={styles.timer}>
        {timeLabel}
      </ThemedText>

      <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
        <ProgressTrack widthPercent={ratio * 100} color={theme.primary} />
      </View>

      <ThemedText type="caption" themeColor={goalReached ? 'primary' : 'textSecondary'}>
        {goalReached ? t('fasting.goalReached') : t('fasting.remaining', { hours: remainingDuration.hours, minutes: remainingDuration.minutes })}
      </ThemedText>

      <Button variant={isFasting ? 'secondary' : 'primary'} fullWidth onPress={isFasting ? handleEnd : handleStart}>
        {isFasting ? t('fasting.endButton') : t('fasting.startButton')}
      </Button>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  timer: {
    textAlign: 'center',
  },
});
