import { useEffect, useState } from 'react';
import { onNotify } from '../lib/notify';

export default function Toast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => onNotify(setMessage), []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 12_000);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;
  return (
    <div role="alert" className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[92vw] max-w-lg bg-red-600 text-white rounded-md shadow-lg px-4 py-3 flex items-start gap-3">
      <span className="flex-1 text-sm">{message}</span>
      <button onClick={() => setMessage(null)} aria-label="Meldung schließen" className="text-xl leading-none">&times;</button>
    </div>
  );
}
