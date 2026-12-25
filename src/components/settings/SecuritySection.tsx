import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { exportAll } from '../../lib/db';
import { notifyError } from '../../lib/notify';
import { downloadBlob } from '../../lib/download';
import { toISODateString } from '../../utils/dateUtils';
import EnrollFactor from '../auth/EnrollFactor';

interface Factor { id: string; friendly_name?: string }

export default function SecuritySection() {
  const [factors, setFactors] = useState<Factor[]>([]);
  const [adding, setAdding] = useState(false);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) notifyError(error);
    else setFactors(data.totp);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const remove = async (f: Factor) => {
    if (!window.confirm(`Gerät „${f.friendly_name}“ wirklich entfernen?`)) return;
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error) notifyError(error);
    await load();
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return notifyError(error);
    setPassword('');
    setMessage('Passwort geändert.');
  };

  const download = async () => {
    try {
      const data = await exportAll();
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
        `buchungsportal-${toISODateString(new Date())}.json`);
    } catch (err) {
      notifyError(err);
    }
  };

  const card = 'bg-white rounded-lg border border-gray-200 p-5';
  const heading = 'text-base font-semibold text-gray-800 mb-3';
  return (
    <div className="space-y-6 mt-6">
      <section className={card}>
        <h3 className={heading}>Zweiter Faktor</h3>
        <ul className="divide-y divide-gray-100 mb-3">
          {factors.map(f => (
            <li key={f.id} className="flex justify-between items-center py-2 text-sm">
              <span>{f.friendly_name || 'Gerät'}</span>
              {factors.length > 1 && (
                <button onClick={() => remove(f)} className="text-red-600 hover:underline">Entfernen</button>
              )}
            </li>
          ))}
        </ul>
        {factors.length === 1 && (
          <p className="text-sm text-amber-700 mb-3">Bitte ein zweites Gerät einrichten. Sonst ist der Zugang weg, wenn dieses verloren geht.</p>
        )}
        {adding
          ? <EnrollFactor onDone={async () => { setAdding(false); await load(); }} />
          : <button onClick={() => setAdding(true)} className="btn btn-secondary text-sm">Gerät hinzufügen</button>}
      </section>

      <section className={card}>
        <h3 className={heading}>Passwort ändern</h3>
        <form onSubmit={changePassword} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-48">
            <label htmlFor="new-password" className="label">Neues Passwort (mindestens 12 Zeichen)</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength={12} required className="input"
              value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-secondary text-sm">Ändern</button>
        </form>
        {message && <p role="status" className="text-sm text-green-700 mt-2">{message}</p>}
      </section>

      <section className={card}>
        <h3 className={heading}>Datensicherung</h3>
        <p className="text-sm text-gray-600 mb-3">Die Datei enthält alle Gästedaten unverschlüsselt. Bitte sicher aufbewahren.</p>
        <button onClick={download} className="btn btn-secondary text-sm">Alle Daten herunterladen</button>
      </section>
    </div>
  );
}
