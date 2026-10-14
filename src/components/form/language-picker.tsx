import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';

type LanguagePickerProps = {
  value: LanguageCode;
  onChange: (code: LanguageCode) => void;
};

export function LanguagePicker({ value, onChange }: LanguagePickerProps) {
  return (
    <View style={styles.container}>
      {SUPPORTED_LANGUAGES.map((language) => {
        const selected = language.code === value;
        return (
          <Pressable
            key={language.code}
            onPress={() => onChange(language.code)}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type={selected ? 'backgroundSelected' : 'backgroundElement'} style={styles.row}>
              <ThemedText type="smallBold">{language.nativeLabel}</ThemedText>
            </ThemedView>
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
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
});
