import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ChevronRight } from '@/components/settings/settings-row';
import { Chip, ListRow, Toggle } from '@/components/ui';
import { Layout, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { FASTING_PROTOCOL_HOURS, type FastingProtocolHours } from '@/features/fasting/fasting';
import { useTheme } from '@/hooks/use-theme';

const ICON_TILE_SIZE = 36;
const ICON_GLYPH_SIZE = 18;
const ROW_MIN_HEIGHT = 56;
const CHIP_ROW_INDENT = ICON_TILE_SIZE + Spacing.three;

function MenuIcon({ icon, bg, tint }: { icon: SymbolViewProps['name']; bg: ThemeColor; tint: ThemeColor }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconTile, { backgroundColor: theme[bg] }]}>
      <SymbolView name={icon} size={ICON_GLYPH_SIZE} tintColor={theme[tint]} />
    </View>
  );
}

type ProfileMenuCardProps = {
  onAchievementsPress: () => void;
  fastingEnabled: boolean;
  onFastingToggle: (next: boolean) => void;
  fastingProtocolHours: FastingProtocolHours;
  onFastingProtocolChange: (hours: FastingProtocolHours) => void;
  onRemindersPress: () => void;
  onSettingsPress: () => void;
};

export function ProfileMenuCard({
  onAchievementsPress,
  fastingEnabled,
  onFastingToggle,
  fastingProtocolHours,
  onFastingProtocolChange,
  onRemindersPress,
  onSettingsPress,
}: ProfileMenuCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
      <ListRow
        title={t('achievements.screenTitle')}
        left={<MenuIcon icon={{ ios: 'star.fill', android: 'star', web: 'star' }} bg="carbsSoft" tint="onCarbsSoft" />}
        right={<ChevronRight />}
        onPress={onAchievementsPress}
        divider
        style={styles.row}
      />
      <ListRow
        title={t('fasting.toggleLabel')}
        left={<MenuIcon icon={{ ios: 'timer', android: 'timer', web: 'timer' }} bg="proteinSoft" tint="onProteinSoft" />}
        right={<Toggle value={fastingEnabled} onValueChange={onFastingToggle} accessibilityLabel={t('fasting.toggleLabel')} />}
        divider={!fastingEnabled}
        style={styles.row}
      />
      {fastingEnabled ? (
        <View style={[styles.chipRow, { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
          {FASTING_PROTOCOL_HOURS.map((hours) => (
            <Chip
              key={hours}
              label={t('fasting.protocolChip', { hours })}
              selected={fastingProtocolHours === hours}
              onPress={() => onFastingProtocolChange(hours)}
            />
          ))}
        </View>
      ) : null}
      <ListRow
        title={t('reminders.title')}
        left={<MenuIcon icon={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }} bg="carbsSoft" tint="onCarbsSoft" />}
        right={<ChevronRight />}
        onPress={onRemindersPress}
        divider
        style={styles.row}
      />
      <ListRow
        title={t('modals.settings')}
        left={<MenuIcon icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }} bg="fatSoft" tint="onFatSoft" />}
        right={<ChevronRight />}
        onPress={onSettingsPress}
        style={styles.row}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  row: {
    minHeight: ROW_MIN_HEIGHT,
  },
  iconTile: {
    width: ICON_TILE_SIZE,
    height: ICON_TILE_SIZE,
    flexShrink: 0,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingLeft: CHIP_ROW_INDENT,
    paddingBottom: Spacing.three,
    minHeight: Layout.minTouch,
  },
});
