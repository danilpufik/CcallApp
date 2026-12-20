import { SymbolView } from 'expo-symbols';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale } from '@/components/ui';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ICON_SIZE = 34;
const ICON_GLYPH_SIZE = 17;

export function ChevronRight() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={theme.textSecondary} />;
}

/** The icon-circle alone — exported so the "Тема" row (icon + label on one
 * line, `PillTabs` full-width on the next) can reuse the exact same circle
 * without going through the rest of `SettingsRow`'s single-line layout. */
export function SettingsRowIcon({
  icon,
  bg,
  tint,
  danger = false,
}: {
  icon: { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
  bg: ThemeColor;
  tint: ThemeColor;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.icon, { backgroundColor: theme[danger ? 'muted' : bg] }]}>
      <SymbolView name={icon} size={ICON_GLYPH_SIZE} tintColor={theme[danger ? 'danger' : tint]} />
    </View>
  );
}

type SettingsRowProps = {
  icon: { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
  iconBg: ThemeColor;
  iconTint: ThemeColor;
  title: string;
  /** Plain value text, right-aligned before the chevron (when `onPress` is
   * set) — ignored when `right` is given. */
  value?: string;
  /** Full custom right-side content (macro chips, a toggle…) — replaces the
   * default value/chevron pair entirely; the caller includes its own
   * chevron if the row still navigates. */
  right?: ReactNode;
  onPress?: () => void;
  /** Red icon tint + text, `muted` icon background instead of a soft token —
   * for "Вийти"/"Видалити акаунт". */
  danger?: boolean;
  /** Blocks taps (e.g. while "Вийти"/"Видалити акаунт" is already in
   * flight) without changing the announced `accessibilityLabel` — matches
   * the old `DangerRow`'s behavior exactly, where the static label never
   * flipped to the in-flight "..." text. */
  disabled?: boolean;
  divider?: boolean;
  accessibilityLabel?: string;
};

/** One row inside a `SettingsGroupCard`: icon circle, title (`flexShrink`,
 * up to 2 lines so a long translation wraps instead of crowding the value),
 * and a value+chevron pair (or fully custom `right`) that also shrinks
 * instead of pushing into the title — the exact overlap `settings.tsx`'s
 * old flat rows had at large Dynamic Type / long translations. */
export function SettingsRow({
  icon,
  iconBg,
  iconTint,
  title,
  value,
  right,
  onPress,
  danger = false,
  disabled = false,
  divider = false,
  accessibilityLabel,
}: SettingsRowProps) {
  const theme = useTheme();
  const label = accessibilityLabel ?? (value ? `${title}, ${value}` : title);

  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress || disabled}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? label : undefined}
      accessibilityState={onPress ? { disabled } : undefined}
      style={({ pressed }) => [onPress && pressed && styles.pressed]}>
      <View style={[styles.row, divider && { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
        <SettingsRowIcon icon={icon} bg={iconBg} tint={iconTint} danger={danger} />
        <ThemedText type="default" themeColor={danger ? 'danger' : undefined} style={styles.title} numberOfLines={2}>
          {title}
        </ThemedText>
        {right ?? (
          <View style={styles.valueChevron}>
            {value !== undefined ? (
              <ThemedText type="default" themeColor="textSecondary" numberOfLines={1} style={styles.value}>
                {value}
              </ThemedText>
            ) : null}
            {onPress ? <ChevronRight /> : null}
          </View>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 48,
    paddingVertical: Spacing.two,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    flexShrink: 0,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    flexShrink: 1,
  },
  valueChevron: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: Spacing.one,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  pressed: {
    opacity: 0.7,
  },
});
