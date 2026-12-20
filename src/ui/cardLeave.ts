import { useEffect, useRef, useState } from "react";

/** Matches the medium motion used when a screen fades through. */
export const CARD_LEAVE_MS = 250;

export function cardLeaveMs(): number {
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  return CARD_LEAVE_MS;
}

/** Holds a card on screen long enough for its leave animation, then runs the save. */
export function useCardLeave() {
  const [leaving, setLeaving] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function leaveThen(key: string, action: () => void | Promise<void>) {
    if (leaving) return;
    setLeaving(key);
    timer.current = window.setTimeout(() => {
      void Promise.resolve(action()).finally(() => setLeaving(null));
    }, cardLeaveMs());
  }
  return { leaving, leaveThen };
}
