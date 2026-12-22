"use client";
/** @registry name="locked-action" type="ui" title="Locked Action" description="Wraps an unavailable button in a keyboard-focusable trigger that explains why it is locked in a tooltip and gives subtle refusal feedback." */

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from "./button";
import { Tooltip } from "./tooltip";
import type { FloatingSide } from "./use-floating";
import { isLockedActivationKey, REFUSAL_SHAKE_FRAMES } from "./locked-action-utils";

export interface LockedActionProps extends Omit<ButtonProps, "disabled"> {
  /** Explains why the action is currently unavailable. Shown in the tooltip and announced to screen readers. */
  reason: string;
  /** Optional muted second line inside the tooltip. */
  reasonDescription?: ReactNode;
  /** Toggle to `false` to render a normal interactive Button without changing layout. Default true. */
  locked?: boolean;
  /** Preferred side for the reason tooltip. Default "bottom". */
  side?: FloatingSide;
  /** Button visual variant. Default "secondary". */
  variant?: ButtonVariant;
  /** Button size. Default "md". */
  size?: ButtonSize;
  /** Optional callback fired when a user clicks or presses Enter/Space while locked. */
  onLockedAttempt?: () => void;
}

const WRAPPER_RADIUS: Record<ButtonSize, string> = {
  xs: "rounded-[7px]",
  sm: "rounded-[8px]",
  md: "rounded-[9px]",
  lg: "rounded-[10px]",
};

/**
 * An action the viewer may take in general but not right now (a role limit, a billing cap,
 * an immutable release). When `locked` is true, the disabled button sits inside a focusable
 * wrapper (`tabIndex={0}` `role="group"`) so keyboard and pointer users can read why it is
 * locked in a Knowns Tooltip. Pressing it reveals the tooltip and plays a subtle horizontal
 * refusal shake (instant with zero motion under `prefers-reduced-motion`). Set `locked={false}`
 * to switch seamlessly to a normal interactive Button.
 */
export function LockedAction({
  reason,
  reasonDescription,
  locked = true,
  side = "bottom",
  variant = "secondary",
  size = "md",
  onLockedAttempt,
  onClick,
  children,
  className,
  ...buttonProps
}: LockedActionProps) {
  const [open, setOpen] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const animRef = useRef<Animation | null>(null);

  useEffect(() => {
    return () => {
      animRef.current?.cancel();
    };
  }, []);

  if (!locked) {
    return (
      <Button variant={variant} size={size} onClick={onClick} className={className} {...buttonProps}>
        {children}
      </Button>
    );
  }

  const handleLockedAttempt = () => {
    setOpen(true);
    setAttempts((n) => n + 1);
    onLockedAttempt?.();

    const el = wrapperRef.current;
    if (!el || prefersReducedMotion() || typeof el.animate !== "function") return;
    animRef.current?.cancel();
    const anim = el.animate(REFUSAL_SHAKE_FRAMES, { duration: MOTION.slow, easing: EASE.out });
    anim.finished?.catch(() => {});
    animRef.current = anim;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (isLockedActivationKey(event.key)) {
      event.preventDefault();
      handleLockedAttempt();
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <Tooltip content={reason} description={reasonDescription} side={side} open={open} onOpenChange={setOpen}>
      <span
        ref={wrapperRef}
        data-slot="locked-action"
        data-locked="true"
        data-attempts={attempts || undefined}
        tabIndex={0}
        role="group"
        aria-disabled="true"
        onClick={handleLockedAttempt}
        onKeyDown={handleKeyDown}
        onBlur={() => setOpen(false)}
        className={cn("inline-flex max-w-full cursor-not-allowed outline-none", WRAPPER_RADIUS[size], focusRing)}
      >
        <Button
          type="button"
          variant={variant}
          size={size}
          tabIndex={-1}
          disabled
          aria-disabled="true"
          className={cn("pointer-events-none", className)}
          {...buttonProps}
        >
          {children}
        </Button>
        <span className="sr-only">{reason}</span>
      </span>
    </Tooltip>
  );
}
