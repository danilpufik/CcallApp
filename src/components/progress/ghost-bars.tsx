import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AREA_HEIGHT = 110;
// Hand-picked, not data-driven — this is a placeholder shape, not a chart.
const BAR_HEIGHTS_PERCENT = [40, 62, 50, 78, 58, 90, 70];

type GhostBarsProps = {
  /** `progress.noWeightEntries` (0 entries) or `progress.needMoreEntries`
   * (1 entry) — the caller already knows which, this just renders it. */
  label: string;
};

/** Static placeholder for `WeightBarsChart`'s 0/1-entry states — 7 dashed,
 * faintly-filled bars instead of a bare dashed note, so an empty "Progress"
 * screen reads as "your chart will look like this" rather than a dead end.
 * No animation: these never represent real data, so nothing should ever
 * draw/reveal. */
export function GhostBars({ label }: GhostBarsProps) {
  const theme = useTheme();
  const borderColor = `${theme.textSecondary}40`;
  const backgroundColor = `${theme.textSecondary}12`;

  return (
    <View accessible accessibilityLabel={label}>
      <View style={styles.area}>
        {BAR_HEIGHTS_PERCENT.map((heightPercent, index) => (
          <View key={index} style={[styles.bar, { height: `${heightPercent}%`, borderColor, backgroundColor }]} />
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={styles.caption}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    height: AREA_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  bar: {
    flex: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  caption: {
    textAlign: 'center',
    marginTop: Spacing.two,
  },
});
