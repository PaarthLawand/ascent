"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface ToastState {
  message: string;
  onUndo?: () => Promise<void> | void;
}

interface UndoToastContextValue {
  showToast: (message: string, onUndo?: () => Promise<void> | void) => void;
}

const UndoToastContext = createContext<UndoToastContextValue>({
  showToast: () => {},
});

export function useUndoToast() {
  return useContext(UndoToastContext);
}

export function UndoToastProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    setToast(null);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showToast = useCallback(
    (message: string, onUndo?: () => Promise<void> | void) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      setToast({ message, onUndo });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 6000);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleUndo() {
    if (!toast?.onUndo) return;
    const fn = toast.onUndo;
    dismiss();
    await fn();
  }

  return (
    <UndoToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-50 w-[calc(100%-2rem)] max-w-md rounded-[var(--radius-md)] bg-[var(--ink)] text-[var(--background)] px-4 py-3 flex items-center justify-between gap-3 border border-[var(--hairline)] shadow-sm"
        >
          <span className="text-sm">{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={handleUndo}
              className="min-h-[36px] px-2.5 rounded-[var(--radius-sm)] bg-[var(--highlight)] text-[var(--ink-on-accent)] text-xs font-semibold shrink-0"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </UndoToastContext.Provider>
  );
}
