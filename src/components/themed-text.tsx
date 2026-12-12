import { Text, type TextProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { themedTextStyles as styles } from './themed-text-styles';

export type ThemedTextProps = TextProps & {
  type?:
    | 'display'
    | 'default'
    | 'title'
    | 'subtitle'
    | 'headline'
    | 'small'
    | 'smallBold'
    | 'caption'
    | 'label'
    | 'link'
    | 'linkPrimary'
    | 'code';
  themeColor?: ThemeColor;
  /** Fixed-width digits (`fontVariant: ['tabular-nums']`) — use for numbers
   * that change in place (counters, progress values) so neighboring text
   * doesn't shift as the digits change. */
  numeric?: boolean;
};

export function ThemedText({ style, type = 'default', themeColor, numeric = false, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        { color: theme[themeColor ?? (type === 'linkPrimary' ? 'primary' : 'text')] },
        type === 'display' && styles.display,
        type === 'default' && styles.default,
        type === 'title' && styles.title,
        type === 'subtitle' && styles.subtitle,
        type === 'headline' && styles.headline,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'caption' && styles.caption,
        type === 'label' && styles.label,
        type === 'link' && styles.link,
        type === 'linkPrimary' && styles.linkPrimary,
        type === 'code' && styles.code,
        numeric && styles.numeric,
        style,
      ]}
      {...rest}
    />
  );
}
