import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

type OptionListProps<T extends string> = {
  options: { value: T; label: string; description: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

export function OptionList<T extends string>({ options, value, onChange }: OptionListProps<T>) {
  const theme = useTheme();

  return (
    <View style={styles.container} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              haptic.selection();
              onChange(option.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => pressed && styles.pressed}>
            <View
              style={[
                styles.row,
                {
                  backgroundColor: selected ? theme.primarySoft : theme.backgroundElement,
                  borderColor: selected ? theme.primary : theme.border,
                },
              ]}>
              <View style={styles.textCol}>
                <ThemedText type="default" style={styles.title}>
                  {option.label}
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {option.description}
                </ThemedText>
              </View>
              <View style={[styles.radio, { borderColor: selected ? theme.primary : theme.border }]}>
                {selected ? <View style={[styles.radioDot, { backgroundColor: theme.primary }]} /> : null}
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    paddingHorizontal: Layout.cardPadding,
    paddingVertical: Spacing.three,
  },
  textCol: {
    flex: 1,
    gap: Spacing.half,
  },
  title: {
    ...interFont(600),
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pressed: {
    opacity: 0.7,
  },
});
