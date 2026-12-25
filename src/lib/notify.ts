type Listener = (message: string) => void;
let listener: Listener | null = null;

export function onNotify(l: Listener): () => void {
  listener = l;
  return () => { if (listener === l) listener = null; };
}

/** Zeigt eine Fehlermeldung über allen Dialogen an */
export function notifyError(err: unknown): void {
  listener?.(err instanceof Error ? err.message : String(err));
}
