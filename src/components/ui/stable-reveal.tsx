import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

type StableRevealProps = {
  visible: boolean;
  children: ReactNode;
};

/**
 * A live preview/hint (e.g. a calorie-targets summary, a mismatch warning)
 * that flips in and out while its inputs are still being typed would, if
 * simply unmounted, change the surrounding layout's height on every such
 * flip — a visible jump mid-typing. This keeps the last shown `children`
 * mounted at their last height and only fades them out, so the height
 * never collapses back to zero while the user is still typing. Renders
 * nothing until `visible` is true for the first time — there's nothing to
 * freeze yet, so no height to reserve.
 *
 * Syncs `frozen` during render (not in an Effect) whenever `visible` and
 * `children` haven't already converged — the same render-time-update
 * pattern as `useFieldErrorVisibility`. */
export function StableReveal({ visible, children }: StableRevealProps) {
  const [frozen, setFrozen] = useState<ReactNode>(null);

  if (visible && children !== frozen) {
    setFrozen(children);
  }

  if (frozen === null) {
    return null;
  }

  return (
    <View
      style={!visible && styles.hidden}
      pointerEvents={visible ? 'auto' : 'none'}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>
      {frozen}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    opacity: 0,
  },
});
