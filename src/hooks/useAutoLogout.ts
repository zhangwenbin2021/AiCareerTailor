"use client";

import * as React from "react";

type Options = {
  inactivityMs?: number;
  warningMs?: number;
  onWarning?: (minutesLeft: number) => void;
  onLogout?: () => void;
};

export function useAutoLogout({
  inactivityMs = 60 * 60 * 1000,
  warningMs = 5 * 60 * 1000,
  onWarning,
  onLogout,
}: Options) {
  const lastActiveRef = React.useRef<number>(Date.now());
  const warnedRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    const markActive = () => {
      lastActiveRef.current = Date.now();
      warnedRef.current = false;
    };

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    for (const ev of events) window.addEventListener(ev, markActive, { passive: true });

    const tick = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastActiveRef.current;
      const remaining = inactivityMs - elapsed;

      if (remaining <= 0) {
        warnedRef.current = false;
        onLogout?.();
        lastActiveRef.current = now;
        return;
      }

      if (!warnedRef.current && remaining <= warningMs) {
        warnedRef.current = true;
        onWarning?.(Math.ceil(remaining / 60000));
      }
    }, 1000);

    return () => {
      window.clearInterval(tick);
      for (const ev of events) window.removeEventListener(ev, markActive);
    };
  }, [inactivityMs, warningMs, onWarning, onLogout]);
}

