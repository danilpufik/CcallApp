import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui';
import { Duration, resolveDuration } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { getPaceZone, paceMarkerFraction, type PaceZone } from '@/features/onboarding/pace-zone';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimal, formatSignedDecimal } from '@/lib/format-number';
import { kgToLb } from '@/lib/units';

const SCALE_HEIGHT = 8;
const MARKER_WIDTH = 3;
// Segment widths (% of the [0, PACE_SCALE_MAX_KG_PER_WEEK] domain) — see
// `pace-zone.ts`: slow 0-0.25, comfortable 0.25-0.75, fast 0.75-1, capped
// the remaining quarter beyond the safe cap.
const SEGMENT_WIDTHS_PERCENT: Record<Exclude<PaceZone, 'none'>, number> = {
  slow: 20,
  comfortable: 40,
  fast: 20,
  capped: 20,
};

const ZONE_BADGE_KEYS: Record<Exclude<PaceZone, 'none'>, string> = {
  slow: 'onboarding.step2.paceBadgeSlow',
  comfortable: 'onboarding.step2.paceBadgeComfortable',
  fast: 'onboarding.step2.paceBadgeFast',
  capped: 'onboarding.step2.paceBadgeCapped',
};

type PaceCardProps = {
  /** Already committed from step 1 (`profile.weight_kg`'s onboarding-draft
   * equivalent) — always in kg regardless of the user's unit preference. */
  weightKg: number | null;
  /** Step 2's own live (not-yet-committed) goal weight, in kg. */
  goalWeightKg: number | null;
  timeframeWeeks: number | null;
  isImperial: boolean;
  language: string;
};

function ZoneBadge({ zone }: { zone: Exclude<PaceZone, 'none'> }) {
  const { t } = useTranslation();
  const theme = useTheme();

  const { backgroundColor, textColor } =
    zone === 'fast'
      ? { backgroundColor: theme.carbsSoft, textColor: theme.onCarbsSoft }
      : zone === 'capped'
        ? { backgroundColor: `${theme.danger}22`, textColor: theme.danger }
        : { backgroundColor: theme.primarySoft, textColor: theme.onPrimarySoft };

  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <ThemedText type="caption" style={{ color: textColor }}>
        {t(ZONE_BADGE_KEYS[zone])}
      </ThemedText>
    </View>
  );
}

function PaceScale({ zone, paceKgPerWeek }: { zone: Exclude<PaceZone, 'none'>; paceKgPerWeek: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const markerFraction = useSharedValue(paceMarkerFraction(paceKgPerWeek));

  useEffect(() => {
    const target = paceMarkerFraction(paceKgPerWeek);
    const ms = resolveDuration(Duration.base, reduceMotion);
    markerFraction.set(ms <= 0 ? target : withTiming(target, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [paceKgPerWeek, reduceMotion, markerFraction]);

  const markerStyle = useAnimatedStyle(() => ({ left: `${markerFraction.get() * 100}%` }));

  const segmentTokens: Record<Exclude<PaceZone, 'none'>, string> = {
    slow: theme.fatSoft,
    comfortable: theme.fat,
    fast: theme.carbs,
    capped: theme.danger,
  };

  return (
    <View style={styles.scaleWrap}>
      <View style={styles.scaleTrack}>
        <View style={styles.scaleBar}>
          {(Object.keys(SEGMENT_WIDTHS_PERCENT) as (keyof typeof SEGMENT_WIDTHS_PERCENT)[]).map((key) => (
            <View key={key} style={[styles.scaleSegment, { width: `${SEGMENT_WIDTHS_PERCENT[key]}%`, backgroundColor: segmentTokens[key] }]} />
          ))}
        </View>
        {/* A sibling of `scaleBar`, not a child — `scaleBar` itself clips to
         * its own rounded-pill bounds (so the end segments don't each need
         * their own corner radius), but the marker needs to overhang that
         * same bar above/below, so it's positioned against this unclipped
         * wrapper instead. */}
        <Animated.View style={[styles.marker, { backgroundColor: theme.text }, markerStyle]} />
      </View>
      <View style={styles.scaleLabelsRow}>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('onboarding.step2.paceSlow')}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('onboarding.step2.paceComfortable')}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('onboarding.step2.paceFast')}
        </ThemedText>
      </View>
    </View>
  );
}

/** Lets a user see, while still on step 2, whether the pace their own
 * goal+timeframe implies is realistic — before activity level or any
 * calorie math exists yet. Deliberately NOT the same number as step 4's
 * `result.paceKgPerWeek` (that one is the post-safety-floor ACHIEVED pace;
 * this is the raw REQUESTED pace from the two fields alone). */
export function PaceCard({ weightKg, goalWeightKg, timeframeWeeks, isImperial, language }: PaceCardProps) {
  const { t } = useTranslation();
  const unit = isImperial ? 'lb' : t('common.kg');

  if (weightKg === null || goalWeightKg === null || timeframeWeeks === null || timeframeWeeks <= 0) {
    return null;
  }

  const deltaKg = goalWeightKg - weightKg;
  const paceKgPerWeek = Math.abs(deltaKg) / timeframeWeeks;
  const zone = getPaceZone(paceKgPerWeek);

  if (zone === 'none') {
    return (
      <Card padded="large" style={styles.card}>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('onboarding.step2.paceLabel')}
        </ThemedText>
        <ThemedText type="default">{t('onboarding.step2.paceMaintain')}</ThemedText>
      </Card>
    );
  }

  const deltaDisplay = isImperial ? kgToLb(deltaKg) : deltaKg;
  const paceDisplay = isImperial ? kgToLb(paceKgPerWeek) : paceKgPerWeek;
  const deltaText = `${formatSignedDecimal(deltaDisplay, language, 1)} ${unit}`;
  const timeframeText = `${timeframeWeeks} ${t('settings.weeksSuffix')}`;

  return (
    <Card padded="large" style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('onboarding.step2.paceLabel')}
          </ThemedText>
          <View style={styles.valueRow}>
            <ThemedText type="headline" numeric>
              {formatDecimal(paceDisplay, language, 2)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {unit}/{t('settings.weeksSuffix')}
            </ThemedText>
          </View>
        </View>
        <ZoneBadge zone={zone} />
      </View>

      <PaceScale zone={zone} paceKgPerWeek={paceKgPerWeek} />

      <ThemedText type="small" themeColor="textSecondary">
        {t('onboarding.step2.paceSummary', { delta: deltaText, timeframe: timeframeText, unit })}
      </ThemedText>
      {zone === 'capped' ? (
        <ThemedText type="small" themeColor="danger">
          {t('onboarding.step2.paceCappedNote')}
        </ThemedText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  scaleWrap: {
    gap: Spacing.one,
  },
  scaleTrack: {
    justifyContent: 'center',
  },
  scaleBar: {
    flexDirection: 'row',
    height: SCALE_HEIGHT,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  scaleSegment: {
    height: SCALE_HEIGHT,
  },
  marker: {
    position: 'absolute',
    top: -2,
    width: MARKER_WIDTH,
    height: SCALE_HEIGHT + 4,
    borderRadius: MARKER_WIDTH / 2,
    marginLeft: -MARKER_WIDTH / 2,
  },
  scaleLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
