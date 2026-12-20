import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale } from '@/components/ui';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

const LEVEL_BAR_HEIGHTS_PERCENT = [20, 40, 60, 80, 100];
const LEVEL_ICON_HEIGHT = 22;
const RADIO_SIZE = 22;

/** The 5-bar "signal strength"-style activity-level glyph — `levelIndex + 1`
 * bars filled in `primary`, the rest a faint `textSecondary` tint. Purely
 * decorative (the card's own text already states the level), so it carries
 * no accessibility role of its own. */
function ActivityLevelIcon({ levelIndex }: { levelIndex: number }) {
  const theme = useTheme();
  const filledCount = levelIndex + 1;

  return (
    <View style={styles.levelIcon}>
      {LEVEL_BAR_HEIGHTS_PERCENT.map((heightPercent, index) => (
        <View
          key={index}
          style={[
            styles.levelBar,
            { height: (LEVEL_ICON_HEIGHT * heightPercent) / 100, backgroundColor: index < filledCount ? theme.primary : `${theme.textSecondary}40` },
          ]}
        />
      ))}
    </View>
  );
}

type ActivityCardProps = {
  levelIndex: number;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
};

/** One activity-level choice on onboarding step 3 — a bordered card (not
 * `SelectRow`'s flat divided line) so the 5 options read as equally-weighed
 * choices instead of a short settings list; `SelectRow` itself stays for
 * `settings-plan.tsx`'s own activity-level picker. */
export function ActivityCard({ levelIndex, title, description, selected, onPress }: ActivityCardProps) {
  const theme = useTheme();

  function handlePress() {
    haptic.selection();
    onPress();
  }

  return (
    <PressableScale
      onPress={handlePress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${description}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: selected ? theme.primarySoft : theme.backgroundElement, borderColor: selected ? `${theme.primary}99` : theme.border },
        pressed && styles.pressed,
      ]}>
      <ActivityLevelIcon levelIndex={levelIndex} />
      <View style={styles.texts}>
        <ThemedText type="default" themeColor={selected ? 'onPrimarySoft' : 'text'} style={styles.title}>
          {title}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={3}>
          {description}
        </ThemedText>
      </View>
      <View style={[styles.radio, { borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.primary : 'transparent' }]}>
        {selected ? <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={13} tintColor={theme.onPrimary} /> : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.three,
  },
  levelIcon: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  levelBar: {
    width: 4,
    borderRadius: 2,
  },
  texts: {
    flex: 1,
    gap: Spacing.half,
  },
  title: {
    ...interFont(600),
  },
  radio: {
    width: RADIO_SIZE,
    height: RADIO_SIZE,
    borderRadius: RADIO_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
});
