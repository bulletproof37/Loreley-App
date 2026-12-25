import { useState, useEffect, useCallback, useRef } from 'react';
import { ERRORS } from '../utils/constants';

const REFRESH_MS = 60_000;
const EMPTY: never[] = [];

/**
 * Lädt Daten und hält sie aktuell: beim Zurückkehren ins Fenster und jede Minute,
 * weil Mensch und KI-Agent gleichzeitig im Portal arbeiten können.
 */
export function useLive<T>(load: () => Promise<T[]>) {
  // Merkt sich, zu welcher Abfrage (z. B. welchem Jahr) die Daten gehören, damit nach einem
  // Wechsel nie Daten des vorigen Jahres als die des neuen erscheinen.
  const [result, setResult] = useState<{ load: typeof load; items: T[] } | null>(null);
  const [failure, setFailure] = useState<{ load: typeof load; message: string } | null>(null);
  const run = useRef(0);

  const refetch = useCallback(async () => {
    const current = ++run.current; // veraltete Antworten verwerfen
    try {
      const data = await load();
      if (current !== run.current) return;
      setResult({ load, items: data });
      setFailure(null);
    } catch (err) {
      if (current !== run.current) return;
      setFailure({ load, message: err instanceof Error ? err.message : ERRORS.LOAD_ERROR });
    }
  }, [load]);

  useEffect(() => {
    void refetch();
    const refresh = () => { if (document.visibilityState === 'visible') void refetch(); };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      run.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refetch]);

  const items = result?.load === load ? result.items : (EMPTY as T[]);
  const error = failure?.load === load ? failure.message : null;
  return { items, loading: result?.load !== load && !error, error, refetch };
}
