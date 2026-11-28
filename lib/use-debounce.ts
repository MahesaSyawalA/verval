"use client";

import { useEffect, useState } from "react";

/**
 * Menunda pembaruan nilai sampai pengguna berhenti mengubahnya selama `delayMs`,
 * berguna untuk menghemat request API pada input pencarian server-side.
 */
export function useDebounce<T>(value: T, delayMs: number = 350): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
