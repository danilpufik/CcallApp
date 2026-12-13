import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, ListRow } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { haptic } from '@/lib/haptics';

type LanguagePickerProps = {
  value: LanguageCode;
  onChange: (code: LanguageCode) => void;
  /** 'list' (default, used in Settings) shows rows with a checkmark.
   * 'chips' is a compact wrapped-chip layout for the welcome screen. */
  variant?: 'list' | 'chips';
};

export function LanguagePicker({ value, onChange, variant = 'list' }: LanguagePickerProps) {
  const theme = useTheme();

  if (variant === 'chips') {
    return (
      <View style={styles.chipsWrap}>
        {SUPPORTED_LANGUAGES.map((language) => (
          <Chip
            key={language.code}
            label={language.nativeLabel}
            tone="soft"
            selected={language.code === value}
            onPress={() => {
              haptic.selection();
              onChange(language.code);
            }}
          />
        ))}
      </View>
    );
  }

  return (
    <Card padded={false}>
      {SUPPORTED_LANGUAGES.map((language, index) => {
        const selected = language.code === value;
        return (
          <ListRow
            key={language.code}
            title={language.nativeLabel}
            onPress={() => {
              haptic.selection();
              onChange(language.code);
            }}
            divider={index < SUPPORTED_LANGUAGES.length - 1}
            style={[styles.row, selected ? { backgroundColor: theme.primarySoft } : null]}
            right={selected ? <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={18} tintColor={theme.primary} /> : undefined}
          />
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
