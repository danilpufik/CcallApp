import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, DashedNote, Skeleton, useConfirmDialog } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useProgressPhotos, type ProgressPhoto } from '@/features/progress-photos/use-progress-photos';
import { useTheme } from '@/hooks/use-theme';
import { formatDisplayDate } from '@/lib/date';
import { useIsOnline } from '@/lib/network';

const THUMB_SIZE = 104;

function photoDateLabel(photo: ProgressPhoto, t: (key: string) => string): string {
  return formatDisplayDate(photo.createdAt.slice(0, 10), t);
}

export function ProgressPhotosSection() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { confirm } = useConfirmDialog();
  const isOnline = useIsOnline();
  const { data: photos, isLoading, error, fetchStatus, isUploading, uploadError, deletingPath, upload, remove } = useProgressPhotos();
  const [viewerPhoto, setViewerPhoto] = useState<ProgressPhoto | null>(null);

  async function pick(source: 'camera' | 'library') {
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (result.canceled || !result.assets[0]) {
      return;
    }
    await upload(result.assets[0]);
  }

  function handleDelete(photo: ProgressPhoto) {
    confirm({
      title: t('confirm.deleteTitle', { name: photoDateLabel(photo, t) }),
      message: t('confirm.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        setViewerPhoto(null);
        remove(photo.path);
      },
    });
  }

  const isUnavailable = !!error;
  const isPausedWithoutData = fetchStatus === 'paused' && photos === undefined;
  const actionsDisabled = !isOnline || isUploading;

  return (
    <>
      <Card padded="large" style={styles.card}>
        <View style={styles.actionRow}>
          <Button variant="secondary" size="sm" style={styles.actionButton} disabled={actionsDisabled} loading={isUploading} onPress={() => pick('camera')}>
            {t('progress.takePhoto')}
          </Button>
          <Button variant="secondary" size="sm" style={styles.actionButton} disabled={actionsDisabled} loading={isUploading} onPress={() => pick('library')}>
            {t('progress.choosePhoto')}
          </Button>
        </View>
        {!isOnline ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {t('progress.photosRequireInternet')}
          </ThemedText>
        ) : null}
        {uploadError ? (
          <ThemedText type="small" themeColor="danger">
            {t(uploadError.i18nKey)}
          </ThemedText>
        ) : null}
      </Card>

      {isLoading ? (
        <Skeleton height={THUMB_SIZE * 2 + Spacing.two} />
      ) : isUnavailable ? (
        <ThemedText type="small" themeColor="danger" style={styles.statusText}>
          {t('progress.photosUnavailable')}
        </ThemedText>
      ) : isPausedWithoutData ? (
        <DashedNote label={t('offline.noCachedData')} />
      ) : photos && photos.length > 0 ? (
        <View style={styles.grid}>
          {photos.map((photo) => (
            <Pressable
              key={photo.path}
              onPress={() => setViewerPhoto(photo)}
              style={styles.thumbWrap}
              accessibilityRole="button"
              accessibilityLabel={photoDateLabel(photo, t)}>
              <Image source={{ uri: photo.signedUrl }} style={styles.thumb} contentFit="cover" />
            </Pressable>
          ))}
        </View>
      ) : (
        <DashedNote label={t('progress.noPhotos')} />
      )}

      <Modal visible={viewerPhoto !== null} transparent animationType="none" onRequestClose={() => setViewerPhoto(null)} statusBarTranslucent>
        {viewerPhoto ? (
          <Animated.View
            style={[styles.viewerOverlay, { backgroundColor: theme.scrim }]}
            entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setViewerPhoto(null)} accessibilityLabel={t('common.close')} />
            <Image source={{ uri: viewerPhoto.signedUrl }} style={styles.viewerImage} contentFit="contain" />
            <View style={styles.viewerFooter}>
              <ThemedText type="small" themeColor="onScrim">
                {photoDateLabel(viewerPhoto, t)}
              </ThemedText>
              <Button
                variant="destructive"
                size="sm"
                disabled={deletingPath === viewerPhoto.path}
                loading={deletingPath === viewerPhoto.path}
                onPress={() => handleDelete(viewerPhoto)}>
                {t('common.delete')}
              </Button>
            </View>
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actionButton: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  thumbWrap: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  viewerOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  viewerImage: {
    width: '100%',
    height: '70%',
  },
  viewerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: Spacing.three,
  },
});
