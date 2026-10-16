import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Circle, Polyline, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatChartLabel } from '@/lib/chart-label';

type WeightChartEntry = {
  date: string;
  weightKg: number;
};

type WeightChartProps = {
  entries: WeightChartEntry[];
};

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 120;
const PADDING = 10;

export function WeightChart({ entries }: WeightChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (entries.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.placeholder}>
        {t('progress.noWeightEntries')}
      </ThemedText>
    );
  }

  if (entries.length === 1) {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.placeholder}>
        {t('progress.needMoreEntries')}
      </ThemedText>
    );
  }

  const weights = entries.map((entry) => entry.weightKg);
  const minWeight = Math.min(...weights);
  const maxWeight = Math.max(...weights);
  const range = maxWeight - minWeight || 1;

  const points = entries.map((entry, index) => {
    const x = PADDING + (index / (entries.length - 1)) * (VIEW_WIDTH - PADDING * 2);
    const y = VIEW_HEIGHT - PADDING - ((entry.weightKg - minWeight) / range) * (VIEW_HEIGHT - PADDING * 2);
    return { x, y };
  });

  const polylinePoints = points.map((point) => `${point.x},${point.y}`).join(' ');

  return (
    <View>
      <View style={styles.labelRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {maxWeight.toFixed(1)} {t('common.kg')}
        </ThemedText>
      </View>
      <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        <Polyline points={polylinePoints} fill="none" stroke={theme.text} strokeWidth={2} />
        {points.map((point, index) => (
          <Circle key={entries[index].date} cx={point.x} cy={point.y} r={2.5} fill={theme.text} />
        ))}
      </Svg>
      <View style={styles.labelRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {formatChartLabel(entries[0].date)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {minWeight.toFixed(1)} {t('common.kg')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatChartLabel(entries[entries.length - 1].date)}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
