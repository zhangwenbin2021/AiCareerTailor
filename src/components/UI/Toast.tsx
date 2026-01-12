"use client";

import * as React from "react";

type ToastType = "success" | "error" | "info" | "warning";

export type ToastItem = {
  id: string;
  type: ToastType;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastContextValue = {
  push: (toast: Omit<ToastItem, "id">, ttlMs?: number) => void;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const push = React.useCallback(
    (toast: Omit<ToastItem, "id">, ttlMs = 3000) => {
      const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, ttlMs);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 space-y-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`w-[320px] max-w-[calc(100vw-2rem)] rounded-lg border bg-white px-3 py-2 text-sm shadow-md ${
              t.type === "success"
                ? "border-green-200 text-green-700"
                : t.type === "error"
                  ? "border-red-200 text-red-700"
                  : t.type === "warning"
                    ? "border-orange-200 text-orange-700"
                    : "border-neutral-200 text-gray-800"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="text-gray-800">{t.message}</div>
              {t.actionLabel && t.onAction ? (
                <button
                  type="button"
                  onClick={t.onAction}
                  className="min-h-[44px] rounded-md px-2 text-sm font-medium text-gray-800 hover:bg-gray-100"
                >
                  {t.actionLabel}
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

