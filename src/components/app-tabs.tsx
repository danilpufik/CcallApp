import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { Colors } from '@/constants/theme';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';

export default function AppTabs() {
  const { t } = useTranslation();
  const colors = Colors[useEffectiveColorScheme()];

  return (
    <NativeTabs
      backgroundColor={colors.backgroundElement}
      // Per-state object form (see NativeTabsProps in the installed
      // expo-router types — build/native-tabs/types.d.ts): `iconColor` and
      // `labelStyle` both accept { default, selected } so the active tab
      // reads as `primary` and the inactive ones as `textSecondary`
      // without needing a separate top-level `tintColor`. `indicatorColor`
      // (android/web only per the same types) uses the soft fill instead
      // of a solid one, to stay consistent with Chip/Button's "soft" tone.
      iconColor={{ default: colors.textSecondary, selected: colors.primary }}
      indicatorColor={colors.primarySoft}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: colors.primary } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('today.tabLabel')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Label>{t('progress.title')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="chart.line.uptrend.xyaxis"
          src={require('@/assets/images/tabIcons/explore.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
