import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';
import { getProductByBarcode } from '@/lib/open-food-facts';

type ScanStatus = 'scanning' | 'looking-up' | 'not-found' | 'error';

export default function BarcodeScannerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? getLocalDateString();
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<ScanStatus>('scanning');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const scannedRef = useRef(false);
  const isOnline = useIsOnline();

  function goToManualEntry() {
    router.replace({ pathname: '/add-food-log', params: { date } });
  }

  function handleScanAgain() {
    scannedRef.current = false;
    setErrorMessage(null);
    setStatus('scanning');
  }

  async function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (scannedRef.current) {
      return;
    }
    scannedRef.current = true;
    if (!isOnline) {
      setErrorMessage(t('offline.searchRequiresInternet'));
      setStatus('error');
      return;
    }
    setStatus('looking-up');
    try {
      const product = await getProductByBarcode(result.data);
      if (!product) {
        setStatus('not-found');
        return;
      }
      router.replace({
        pathname: '/add-food-log',
        params: {
          date,
          name: product.name,
          ...(product.brand ? { brand: product.brand } : {}),
          barcode: product.barcode,
          ...(product.caloriesPer100g !== null ? { caloriesPer100g: String(product.caloriesPer100g) } : {}),
          ...(product.proteinPer100g !== null ? { proteinPer100g: String(product.proteinPer100g) } : {}),
          ...(product.carbsPer100g !== null ? { carbsPer100g: String(product.carbsPer100g) } : {}),
          ...(product.fatPer100g !== null ? { fatPer100g: String(product.fatPer100g) } : {}),
        },
      });
    } catch (e) {
      setErrorMessage(e instanceof AppError ? t(e.i18nKey) : t('barcodeScanner.checkFailed'));
      setStatus('error');
    }
  }

  if (!permission) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="small">{t('barcodeScanner.checkingPermissions')}</ThemedText>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContent}>
          <ThemedText type="small" style={styles.centerText}>
            {t('barcodeScanner.permissionRequired')}
          </ThemedText>
          <Pressable onPress={requestPermission} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={styles.button}>
              <ThemedText type="smallBold">{t('barcodeScanner.grantPermission')}</ThemedText>
            </ThemedView>
          </Pressable>
          <Pressable onPress={goToManualEntry} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type="linkPrimary">{t('foodSearch.manualEntry')}</ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      {status === 'scanning' || status === 'looking-up' ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={handleBarcodeScanned}
        />
      ) : null}

      {status === 'looking-up' ? (
        <View style={styles.overlay}>
          <ThemedView type="backgroundElement" style={styles.overlayCard}>
            <ThemedText type="small">{t('barcodeScanner.lookingUp')}</ThemedText>
          </ThemedView>
        </View>
      ) : null}

      {status === 'not-found' || status === 'error' ? (
        <View style={styles.overlay}>
          <ThemedView type="backgroundElement" style={styles.overlayCard}>
            <ThemedText type="small" style={styles.centerText}>
              {status === 'not-found' ? t('barcodeScanner.notFound') : (errorMessage ?? t('barcodeScanner.genericError'))}
            </ThemedText>
            <Pressable onPress={handleScanAgain} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundSelected" style={styles.button}>
                <ThemedText type="smallBold">{t('barcodeScanner.scanAgain')}</ThemedText>
              </ThemedView>
            </Pressable>
            <Pressable onPress={goToManualEntry} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedText type="linkPrimary">{t('foodSearch.manualEntry')}</ThemedText>
            </Pressable>
          </ThemedView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  centerText: {
    textAlign: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  overlayCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  button: {
    alignSelf: 'stretch',
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
