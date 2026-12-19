import { useEffect, useState } from 'react';

/**
 * `true` only for the render where `itemCount` first goes from 0 to
 * something — the caller uses that single render to stagger its rows in.
 * Every later render (while the list stays non-empty, e.g. the user keeps
 * typing and the result set keeps changing) returns `false`, so rows never
 * re-cascade and typing never "flickers". Once the list empties out again,
 * the next time it fills back in reveals again. */
export function useListFirstReveal(itemCount: number): boolean {
  const [wasEmpty, setWasEmpty] = useState(true);
  const shouldReveal = itemCount > 0 && wasEmpty;

  // Deferred to a `requestAnimationFrame` rather than called synchronously
  // in the effect — same reasoning as `useAfterFirstPaint`'s own comment:
  // the lint rule flags a same-tick setState in an effect as a cascading-
  // render risk, and a frame later is still soon enough for this purpose.
  useEffect(() => {
    const nowEmpty = itemCount === 0;
    if (nowEmpty === wasEmpty) {
      return;
    }
    const id = requestAnimationFrame(() => setWasEmpty(nowEmpty));
    return () => cancelAnimationFrame(id);
  }, [itemCount, wasEmpty]);

  return shouldReveal;
}
