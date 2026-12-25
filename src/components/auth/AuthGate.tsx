import { ReactNode, useCallback, useEffect, useState } from 'react';
import { supabase, isConfigured } from '../../lib/supabase';
import EnrollFactor from './EnrollFactor';

type Step = 'loading' | 'login' | 'enroll' | 'code' | 'ready';
interface Factor { id: string; friendly_name?: string }

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6 w-full max-w-sm">
        <h1 className="text-xl font-bold text-gray-900 mb-4">{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** Zeigt das Portal erst nach Passwort UND zweitem Faktor. Die Datenbank prüft beides noch einmal selbst. */
export default function AuthGate({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<Step>('loading');
  const [factors, setFactors] = useState<Factor[]>([]);
  const [factorId, setFactorId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const evaluate = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return setStep('login');
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.currentLevel === 'aal2') return setStep('ready');
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError || !data) {
      // Sitzung ungültig oder kein Netz: nicht raten, neu anmelden lassen
      setError('Anmeldung konnte nicht geprüft werden. Bitte erneut anmelden.');
      return setStep('login');
    }
    if (data.totp.length === 0) return setStep('enroll');
    setFactors(data.totp);
    setFactorId(data.totp[0].id);
    setStep('code');
  }, []);

  useEffect(() => {
    void evaluate();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { setPassword(''); setCode(''); setStep('login'); }
      // Nicht direkt im Callback abfragen: die Bibliothek hält dort noch eine Sperre
      if (event === 'PASSWORD_RECOVERY') setTimeout(() => {
        window.location.hash = '#/settings';
        void evaluate();
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [evaluate]);

  if (!isConfigured) {
    return <Card title="Buchungsportal"><p className="text-sm text-red-600">Die Verbindung zur Datenbank ist nicht eingerichtet.</p></Card>;
  }

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null); setInfo(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setError(err.status === 400 ? 'E-Mail oder Passwort ist falsch.' : `Anmeldung fehlgeschlagen: ${err.message}`);
    } else {
      setPassword('');
      await evaluate();
    }
    setBusy(false);
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, '') });
    setCode('');
    if (err) setError('Der Code ist falsch oder abgelaufen.');
    else await evaluate();
    setBusy(false);
  };

  const forgot = async () => {
    setError(null);
    if (!email.trim()) return setError('Bitte zuerst die E-Mail-Adresse eintragen.');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + window.location.pathname
    });
    if (err) setError(`E-Mail konnte nicht gesendet werden: ${err.message}`);
    else setInfo('Falls das Konto existiert, ist eine E-Mail unterwegs. Den Link bitte in diesem Browser öffnen.');
  };

  const messages = (
    <>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {info && <p role="status" className="text-sm text-green-700">{info}</p>}
    </>
  );

  switch (step) {
    case 'ready':
      return <>{children}</>;
    case 'loading':
      return <Card title="Buchungsportal"><p className="text-sm text-gray-500">Lade …</p></Card>;
    case 'enroll':
      return (
        <Card title="Zweiten Faktor einrichten">
          <EnrollFactor onDone={evaluate} />
          <button onClick={() => supabase.auth.signOut({ scope: 'local' })} className="mt-4 text-sm text-blue-600 hover:underline">Abmelden</button>
        </Card>
      );
    case 'code':
      return (
        <Card title="Bestätigungscode">
          <form onSubmit={verify} className="space-y-4">
            {factors.length > 1 && (
              <div>
                <label htmlFor="factor" className="label">Gerät</label>
                <select id="factor" className="select" value={factorId} onChange={e => setFactorId(e.target.value)}>
                  {factors.map(f => <option key={f.id} value={f.id}>{f.friendly_name || 'Gerät'}</option>)}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="code" className="label">6-stelliger Code aus der Authenticator-App</label>
              <input id="code" name="code" className="input" inputMode="numeric" autoComplete="one-time-code"
                autoFocus required value={code} onChange={e => setCode(e.target.value)} />
            </div>
            {messages}
            <button type="submit" disabled={busy} className="btn btn-primary w-full disabled:opacity-50">Bestätigen</button>
          </form>
          <button onClick={() => supabase.auth.signOut({ scope: 'local' })} className="mt-4 text-sm text-blue-600 hover:underline">Abmelden</button>
        </Card>
      );
    default:
      return (
        <Card title="Buchungsportal">
          <form onSubmit={login} className="space-y-4">
            <div>
              <label htmlFor="email" className="label">E-Mail</label>
              <input id="email" name="email" type="email" className="input" autoComplete="username" required
                value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="password" className="label">Passwort</label>
              <input id="password" name="password" type="password" className="input" autoComplete="current-password" required
                value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            {messages}
            <button type="submit" disabled={busy} className="btn btn-primary w-full disabled:opacity-50">Anmelden</button>
          </form>
          <button onClick={forgot} className="mt-4 text-sm text-blue-600 hover:underline">Passwort vergessen</button>
        </Card>
      );
  }
}
