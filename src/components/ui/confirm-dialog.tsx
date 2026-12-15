import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { Duration } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

import { Button } from './button';
import { resolveConfirmDialogAction, type ConfirmDialogRequest } from './confirm-dialog-logic';

type ConfirmRequest = ConfirmDialogRequest;

interface ConfirmDialogContextValue {
  /** Opens a single confirm dialog — replaces one-step "arm, re-tap within
   * N seconds" buttons app-wide with an explicit modal. `onConfirm` fires
   * exactly once, only on an actual confirm tap. */
  confirm: (request: ConfirmRequest) => void;
}

const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null);

export function useConfirmDialog(): ConfirmDialogContextValue {
  const ctx = useContext(ConfirmDialogContext);
  if (!ctx) {
    throw new Error('useConfirmDialog must be used within a ConfirmDialogProvider');
  }
  return ctx;
}

export function ConfirmDialogProvider({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const cancelLabel = t('common.cancel');

  const value = useMemo<ConfirmDialogContextValue>(
    () => ({
      confirm: (next) => {
        haptic.warning();
        if (Platform.OS === 'ios') {
          // iOS: a React Native <Modal> is presented from the ROOT view
          // controller, so when the caller is itself a native-stack modal
          // (Settings, add-food, …) the presentation silently fails and
          // leaves an invisible layer that swallows every touch afterwards.
          // The system alert always presents from the top-most controller
          // and its button callbacks run after it has fully closed.
          Alert.alert(
            next.title,
            next.message,
            [
              { text: cancelLabel, style: 'cancel' },
              { text: next.confirmLabel, style: 'destructive', onPress: next.onConfirm },
            ],
            { cancelable: true }
          );
          return;
        }
        setRequest(next);
      },
    }),
    [cancelLabel]
  );

  function handleCancel() {
    setRequest(null);
    resolveConfirmDialogAction(request, 'cancel')?.();
  }

  function handleConfirm() {
    const callback = resolveConfirmDialogAction(request, 'confirm');
    setRequest(null);
    callback?.();
  }

  return (
    <ConfirmDialogContext.Provider value={value}>
      {children}
      <ConfirmDialogModal request={request} cancelLabel={cancelLabel} onCancel={handleCancel} onConfirm={handleConfirm} />
    </ConfirmDialogContext.Provider>
  );
}

function ConfirmDialogModal({
  request,
  cancelLabel,
  onCancel,
  onConfirm,
}: {
  request: ConfirmRequest | null;
  cancelLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const visible = request !== null;
  // RN 0.88: a ref to a host View is typed via its instance type, not the
  // component type itself (see react-native's exported `ViewInstance`).
  const cardRef = useRef<ViewInstance>(null);

  useEffect(() => {
    // Moves keyboard focus off whatever's behind the dialog and onto the
    // dialog itself — "Cancel" is the first focusable element inside it, so
    // a Tab press from here reaches the safer action first. Only meaningful
    // on web (no keyboard-focus concept on a touch screen); native's
    // hardware Back is instead handled by `Modal`'s own `onRequestClose`.
    if (Platform.OS === 'web' && visible) {
      cardRef.current?.focus();
    }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel} statusBarTranslucent>
      {request ? (
        <Animated.View
          style={styles.overlay}
          entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
          <Pressable
            style={[StyleSheet.absoluteFill, styles.scrim, { backgroundColor: theme.scrim }]}
            onPress={onCancel}
            accessibilityLabel={cancelLabel}
          />
          <View
            ref={cardRef}
            focusable
            style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
            accessibilityViewIsModal
            role={Platform.OS === 'web' ? 'alertdialog' : undefined}>
            <ThemedText type="headline">{request.title}</ThemedText>
            {request.message ? (
              <ThemedText type="caption" themeColor="textSecondary">
                {request.message}
              </ThemedText>
            ) : null}
            <View style={styles.buttonRow}>
              <Button variant="secondary" onPress={onCancel} style={styles.button}>
                {cancelLabel}
              </Button>
              <Button variant="destructive" onPress={onConfirm} style={styles.button}>
                {request.confirmLabel}
              </Button>
            </View>
          </View>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  scrim: {
    // Dims via opacity, not an alpha channel baked into the color — the
    // dialog card below is a separate sibling, so its own opacity (full)
    // is unaffected.
    opacity: 0.7,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  button: {
    flex: 1,
  },
});
