"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export type ToastTone = "info" | "success" | "spark" | "error";

export type ToastInput =
  | string
  | {
      title: string;
      description?: string;
      tone?: ToastTone;
      durationMs?: number;
    };

type ToastItem = {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  durationMs: number;
};

type ToastContextValue = {
  toast: (input: ToastInput) => string;
  dismiss: (id: string) => void;
};

const noop = () => "";
const ToastContext = createContext<ToastContextValue>({
  toast: noop,
  dismiss: () => {},
});

function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === "success") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M5 12.5 9.5 17 19 7.5" />
      </svg>
    );
  }
  if (tone === "spark") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 3 14.4 9.6 21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z" />
      </svg>
    );
  }
  if (tone === "error") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16.2h.01" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number) => {
      const existing = timersRef.current.get(id);
      if (existing !== undefined) window.clearTimeout(existing);
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    []
  );

  const toast = useCallback(
    (input: ToastInput) => {
      const opts = typeof input === "string" ? { title: input } : input;
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const next: ToastItem = {
        id,
        title: opts.title,
        description: opts.description,
        tone: opts.tone ?? "info",
        durationMs: opts.durationMs ?? 3800,
      };
      setItems((prev) => [next, ...prev].slice(0, 3));
      scheduleDismiss(id, next.durationMs);
      return id;
    },
    [scheduleDismiss]
  );

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      map.forEach((timer) => window.clearTimeout(timer));
      map.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="sp-toast-stack" aria-label="Notifications">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout={!prefersReducedMotion}
              role={item.tone === "error" ? "alert" : "status"}
              aria-live={item.tone === "error" ? "assertive" : "polite"}
              className={`sp-toast is-${item.tone}`}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              onMouseEnter={() => {
                const timer = timersRef.current.get(item.id);
                if (timer !== undefined) {
                  window.clearTimeout(timer);
                  timersRef.current.delete(item.id);
                }
              }}
              onMouseLeave={() => scheduleDismiss(item.id, 1800)}
            >
              <span className="sp-toast-icon" aria-hidden="true">
                <ToneIcon tone={item.tone} />
              </span>
              <div className="sp-toast-body">
                <strong className="sp-toast-title">{item.title}</strong>
                {item.description ? <p className="sp-toast-desc">{item.description}</p> : null}
              </div>
              <button
                type="button"
                className="sp-toast-close"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
              >
                &times;
              </button>
              <span
                className="sp-toast-progress"
                style={{ animationDuration: `${item.durationMs}ms` }}
                aria-hidden="true"
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
