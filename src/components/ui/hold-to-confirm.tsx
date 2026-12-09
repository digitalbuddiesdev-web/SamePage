"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";

export interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  size?: "sm" | "md" | "lg";
  variant?: "danger" | "primary";
  durationMs?: number;
  label?: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function HoldToConfirmButton({
  onConfirm,
  size = "md",
  variant = "danger",
  durationMs = 1100,
  label = "Hold to confirm",
  holdingLabel = "Keep holding…",
  confirmedLabel = "Confirmed",
  disabled = false,
  className = "",
}: HoldToConfirmButtonProps) {
  const [phase, setPhase] = React.useState<"idle" | "holding" | "confirmed">("idle");
  const [progress, setProgress] = React.useState(0);
  const rafRef = React.useRef<number | null>(null);
  const startRef = React.useRef<number>(0);

  const stopHold = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setPhase((prev) => (prev === "confirmed" ? "confirmed" : "idle"));
    setProgress(0);
  }, []);

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const beginHold = React.useCallback(() => {
    if (disabled || phase === "confirmed") return;
    setPhase("holding");
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(1, elapsed / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        rafRef.current = null;
        setPhase("confirmed");
        setProgress(1);
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, durationMs, onConfirm, phase]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat && phase === "idle") {
      e.preventDefault();
      beginHold();
    }
  };

  const onKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === " " || e.key === "Enter") {
      if (phase === "holding") stopHold();
    }
  };

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onPointerDown={beginHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      data-size={size}
      data-variant={variant}
      data-phase={phase}
      className={`hold-confirm-btn ${className}`.trim()}
      aria-label={phase === "confirmed" ? confirmedLabel : `${label} (press and hold)`}
    >
      <span
        className="hold-confirm-fill"
        style={{ transform: `scaleX(${phase === "confirmed" ? 1 : progress})` }}
        aria-hidden="true"
      />
      <span className="hold-confirm-content">
        <AnimatePresence mode="wait" initial={false}>
          {phase === "confirmed" ? (
            <motion.span
              key="confirmed"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18 }}
              className="hold-confirm-label"
            >
              ✓ {confirmedLabel}
            </motion.span>
          ) : phase === "holding" ? (
            <motion.span
              key="holding"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="hold-confirm-label"
            >
              {holdingLabel}
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="hold-confirm-label"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  );
}
