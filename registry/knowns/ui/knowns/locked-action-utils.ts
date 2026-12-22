/** @registry part-of="locked-action" */
/** Pure helpers for LockedAction: keyboard activation check and refusal shake keyframes. */

/** Returns true for keyboard keys that attempt to activate a button (Enter or Space). */
export function isLockedActivationKey(key: string): boolean {
  return key === "Enter" || key === " ";
}

/** Subtle horizontal refusal shake frames matching Knowns UI's kn-m-shake motion rhythm. */
export const REFUSAL_SHAKE_FRAMES: Keyframe[] = [
  { transform: "translateX(0px)" },
  { transform: "translateX(-2.5px)", offset: 0.2 },
  { transform: "translateX(2px)", offset: 0.45 },
  { transform: "translateX(-1px)", offset: 0.7 },
  { transform: "translateX(0px)" },
];
