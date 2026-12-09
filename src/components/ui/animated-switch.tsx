"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";

export type AnimatedSwitchSize = "sm" | "md" | "lg";

export interface AnimatedSwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  size?: AnimatedSwitchSize;
  onIcon?: React.ReactNode;
  offIcon?: React.ReactNode;
  ariaLabel?: string;
  id?: string;
  className?: string;
}

const SIZE_SPECS: Record<
  AnimatedSwitchSize,
  { trackW: number; trackH: number; knob: number; pad: number }
> = {
  sm: { trackW: 40, trackH: 24, knob: 18, pad: 3 },
  md: { trackW: 50, trackH: 28, knob: 22, pad: 3 },
  lg: { trackW: 60, trackH: 34, knob: 28, pad: 3 },
};

export function AnimatedSwitch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  size = "md",
  onIcon,
  offIcon,
  ariaLabel,
  id,
  className = "",
}: AnimatedSwitchProps) {
  const isControlled = checked !== undefined;
  const [internalChecked, setInternalChecked] = React.useState(defaultChecked);
  const [pressed, setPressed] = React.useState(false);

  const isOn = isControlled ? checked : internalChecked;
  const spec = SIZE_SPECS[size];
  const travel = spec.trackW - spec.knob - spec.pad * 2;
  const stretch = Math.round(spec.knob * 0.24);

  const setNext = React.useCallback(
    (next: boolean) => {
      if (disabled) return;
      if (!isControlled) setInternalChecked(next);
      onCheckedChange?.(next);
    },
    [disabled, isControlled, onCheckedChange]
  );

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => setNext(!isOn)}
      onPointerDown={() => !disabled && setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      style={{
        width: spec.trackW,
        height: spec.trackH,
        padding: spec.pad,
      }}
      className={`animated-switch-track ${isOn ? "is-on" : ""} ${disabled ? "is-disabled" : ""} ${className}`.trim()}
    >
      <motion.span
        className="animated-switch-knob"
        initial={false}
        animate={{
          x: isOn ? (pressed ? travel - stretch : travel) : 0,
          width: pressed ? spec.knob + stretch : spec.knob,
          height: spec.knob,
        }}
        transition={{
          type: "spring",
          stiffness: 520,
          damping: 34,
          mass: 0.85,
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isOn && onIcon ? (
            <motion.span
              key="on"
              className="animated-switch-icon"
              initial={{ opacity: 0, scale: 0.6, rotate: -20 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.6, rotate: 20 }}
              transition={{ duration: 0.16 }}
            >
              {onIcon}
            </motion.span>
          ) : !isOn && offIcon ? (
            <motion.span
              key="off"
              className="animated-switch-icon"
              initial={{ opacity: 0, scale: 0.6, rotate: 20 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.6, rotate: -20 }}
              transition={{ duration: 0.16 }}
            >
              {offIcon}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </motion.span>
    </button>
  );
}
