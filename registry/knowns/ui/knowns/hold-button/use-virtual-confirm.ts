"use client";
/** @registry part-of="hold-button" */
/**
 * The way through a hold for someone who cannot hold: a screen reader, a voice or a switch sends one click with no press
 * behind it. The first such click only asks, the second one confirms. A mouse, a finger or a key never gets here, so a
 * quick press is still not enough. Used by HoldButton and HoldButtonMatrix.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { CONFIRM_GAP_MS, CONFIRM_WAIT_MS, isVirtualClick } from "./hold-button-utils";

export function useVirtualConfirm(enabled: boolean, onConfirm: () => void) {
  const [asking, setAsking] = useState(false);
  const [lapsed, setLapsed] = useState(false);
  const askedAt = useRef(0);
  // Busy, done or disabled: the question is over.
  if (asking && !enabled) setAsking(false);

  const cancel = useCallback(() => {
    setAsking(false);
    setLapsed(false);
  }, []);

  // A question left open would turn a click made much later into a yes.
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => {
      setAsking(false);
      setLapsed(true);
    }, CONFIRM_WAIT_MS);
    return () => clearTimeout(t);
  }, [asking]);

  const onClick = (e: { nativeEvent: MouseEvent }, fromVirtualPointer = false) => {
    if (!enabled || !(fromVirtualPointer || isVirtualClick(e.nativeEvent))) return;
    const now = performance.now();
    if (!asking) {
      askedAt.current = now;
      setLapsed(false);
      setAsking(true);
      return;
    }
    // One double tap can arrive as two clicks: that is still the first answer.
    if (now - askedAt.current < CONFIRM_GAP_MS) return;
    setAsking(false);
    onConfirm();
  };

  return { asking: asking && enabled, lapsed, cancel, onClick };
}
