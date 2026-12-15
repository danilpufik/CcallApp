import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ICON_BOX_SIZE = 34;
// Tighter than any Spacing token (closest are 8/16) — the design calls for
// ~9-12pt between these three compact rows specifically.
const ROW_GAP_PX = 10;

type FeatureSpec = {
  key: string;
  icon: SymbolViewProps['name'];
  titleKey: string;
  subtitleKey: string;
};

const FEATURES: FeatureSpec[] = [
  {
    key: 'pace',
    icon: { ios: 'clock', android: 'schedule', web: 'schedule' },
    titleKey: 'auth.welcomeFeature1Title',
    subtitleKey: 'auth.welcomeFeature1Subtitle',
  },
  {
    key: 'scan',
    icon: { ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' },
    titleKey: 'auth.welcomeFeature2Title',
    subtitleKey: 'auth.welcomeFeature2Subtitle',
  },
  {
    key: 'progress',
    icon: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' },
    titleKey: 'auth.welcomeFeature3Title',
    subtitleKey: 'auth.welcomeFeature3Subtitle',
  },
];

function FeatureRow({ spec }: { spec: FeatureSpec }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={styles.row}>
      <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SymbolView name={spec.icon} size={18} tintColor={theme.onPrimarySoft} />
      </View>
      <View style={styles.texts}>
        <ThemedText type="smallBold">{t(spec.titleKey)}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {t(spec.subtitleKey)}
        </ThemedText>
      </View>
    </View>
  );
}

/** Three short "why this app" lines between the subtitle and the buttons.
 * Hidden below ~640pt tall and trimmed to 2 rows below ~760pt so it can
 * never push the buttons off-screen or collide with the floating chips
 * above — see the height thresholds picked in the parent screen. */
export function WelcomeFeatures({ rows }: { rows: 0 | 2 | 3 }) {
  if (rows === 0) {
    return null;
  }

  const visible = rows === 2 ? [FEATURES[0], FEATURES[2]] : FEATURES;

  return (
    <View style={styles.list}>
      {visible.map((spec) => (
        <FeatureRow key={spec.key} spec={spec} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: ROW_GAP_PX,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconBox: {
    width: ICON_BOX_SIZE,
    height: ICON_BOX_SIZE,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
  },
});
