import { useState } from 'react';
import { supabase } from '../../lib/supabase';

/** Richtet eine Authenticator-App (oder den Tresor des KI-Agenten) als zweiten Faktor ein */
export default function EnrollFactor({ onDone }: { onDone: () => void | Promise<void> }) {
  const [name, setName] = useState('');
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    // Abgebrochene Einrichtungen entfernen, sie blockieren sonst den Namen
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const f of existing?.all ?? []) {
      if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: 'totp', friendlyName: name.trim(), issuer: 'Buchungsportal'
    });
    if (err) setError(/friendly name/i.test(err.message) ? 'Dieser Name ist schon vergeben.' : err.message);
    else setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    setBusy(false);
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setup) return;
    setBusy(true); setError(null);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: setup.id, code: code.replace(/\s/g, '') });
    if (err) setError('Der Code ist falsch oder abgelaufen.');
    else {
      setSetup(null); setCode(''); setName('');
      await onDone();
    }
    setBusy(false);
  };

  if (!setup) {
    return (
      <form onSubmit={start} className="space-y-3">
        <div>
          <label htmlFor="factor-name" className="label">Name des Geräts</label>
          <input id="factor-name" className="input" required maxLength={40} placeholder="z. B. Handy oder KI-Agent"
            value={name} onChange={e => setName(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">Einrichten</button>
      </form>
    );
  }
  return (
    <form onSubmit={confirm} className="space-y-3">
      <p className="text-sm text-gray-600">QR-Code mit der Authenticator-App scannen oder den Schlüssel eintippen:</p>
      <img src={setup.qr} alt="QR-Code für die Authenticator-App" className="w-44 h-44 mx-auto" />
      <code data-testid="totp-secret" className="block text-xs break-all bg-gray-100 rounded p-2">{setup.secret}</code>
      <div>
        <label htmlFor="enroll-code" className="label">Angezeigter 6-stelliger Code</label>
        <input id="enroll-code" className="input" inputMode="numeric" autoComplete="one-time-code" required
          value={code} onChange={e => setCode(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">Aktivieren</button>
    </form>
  );
}
