import { useEffect, useState } from 'react';

/**
 * `false` on the very first render of the screen that calls it, `true`
 * from the next effect flush onward — forever after, even if the screen's
 * data changes shape again. Used to gate per-row `entering`/`exiting`
 * animations: the first paint of a list must never stagger every row in
 * (an "animation storm"), but a row that appears or disappears LATER (the
 * user added/removed something) should animate.
 *
 * `setReady` is deferred to a `requestAnimationFrame` rather than called
 * synchronously in the effect — React Compiler's lint rule
 * (react-hooks/set-state-in-effect) flags a same-tick setState in an effect
 * as a cascading-render risk; a frame later is still "right after the
 * first paint" for this hook's purposes.
 */
export function useAfterFirstPaint(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return ready;
}
