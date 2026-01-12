"use client";

import * as React from "react";

export function useAutoSave<T>(sessionId: string, initialValue: T) {
  const storageKey = `aicareertailor_${sessionId}_edits`;
  const [value, setValue] = React.useState<T>(initialValue);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      // ignore
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  React.useEffect(() => {
    if (!hydrated) return;
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        // ignore
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [storageKey, value, hydrated]);

  const clear = React.useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setValue(initialValue);
  }, [storageKey, initialValue]);

  return { value, setValue, hydrated, clear } as const;
}

