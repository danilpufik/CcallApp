import { createContext, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Duration } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

import { resolveUndoToastAction, type UndoToastRequest } from './undo-toast-logic';

const UNDO_TOAST_DURATION_MS = 5000;

interface UndoToastContextValue {
  /** Shows a single undo toast for ~5s — replaces whatever toast is
   * already showing outright (its own `onUndo` is simply dropped; that
   * record stays deleted). `onUndo` fires exactly once, only on an actual
   * tap on "Undo", never from the toast timing out on its own. */
  showUndo: (request: UndoToastRequest) => void;
}

const UndoToastContext = createContext<UndoToastContextValue | null>(null);

export function useUndoToast(): UndoToastContextValue {
  const ctx = useContext(UndoToastContext);
  if (!ctx) {
    throw new Error('useUndoToast must be used within an UndoToastProvider');
  }
  return ctx;
}

export function UndoToastProvider({ children }: PropsWithChildren) {
  const [request, setRequest] = useState<UndoToastRequest | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearTimer() {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  const value = useMemo<UndoToastContextValue>(
    () => ({
      showUndo: (next) => {
        clearTimer();
        setRequest(next);
        timeoutRef.current = setTimeout(() => {
          timeoutRef.current = null;
          setRequest(null);
        }, UNDO_TOAST_DURATION_MS);
      },
    }),
    []
  );

  function handleUndo() {
    const callback = resolveUndoToastAction(request, 'undo');
    clearTimer();
    setRequest(null);
    if (callback) {
      haptic.success();
      callback();
    }
  }

  return (
    <UndoToastContext.Provider value={value}>
      {children}
      <UndoToastBanner request={request} onUndo={handleUndo} />
    </UndoToastContext.Provider>
  );
}

function UndoToastBanner({ request, onUndo }: { request: UndoToastRequest | null; onUndo: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (!request) {
    return null;
  }

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Animated.View
        style={[styles.toast, { backgroundColor: theme.scrim }]}
        entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
        exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
        accessibilityLiveRegion="polite"
        accessibilityRole={Platform.OS === 'web' ? 'alert' : undefined}>
        <ThemedText type="small" style={[styles.message, { color: theme.onScrim }]}>
          {request.message}
        </ThemedText>
        <Pressable onPress={onUndo} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.undo')}>
          <ThemedText type="smallBold" style={[styles.undoLabel, { color: theme.onScrim }]}>
            {t('common.undo')}
          </ThemedText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: Spacing.three,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    width: '100%',
    maxWidth: 480,
    borderRadius: Radius.pill,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  message: {
    flex: 1,
  },
  undoLabel: {
    textDecorationLine: 'underline',
  },
});
