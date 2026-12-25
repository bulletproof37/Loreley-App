import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { LABELS, ERRORS } from '../utils/constants';
import { calculateNights, toISODateString } from '../utils/dateUtils';
import { Availability, isBusy, isRangeFree } from './availability';

// Eigene Verbindung ohne Anmeldung: diese Seite sieht nie mehr als „frei“ oder „belegt“.
const api = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'http://localhost',
  import.meta.env.VITE_SUPABASE_KEY || 'nicht-konfiguriert',
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'public' } }
);
const REFRESH_MS = 5 * 60_000;
const EMPTY = { last: '', first: '', email: '', phone: '', guests: '2', dogs: '0', message: '', website: '' };

export default function PublicCalendar() {
  const [data, setData] = useState<Availability | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'off' | 'error'>('loading');
  const [houseId, setHouseId] = useState(0);
  const [month, setMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: result, error } = await api.rpc('public_availability');
    if (error) return setState(s => (s === 'ready' ? s : 'error'));
    if (!result) return setState('off');
    const a = result as Availability;
    setData(a);
    setHouseId(h => h || a.houses[0]?.id || 0);
    setState('ready');
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  if (state === 'loading') return <p className="p-4 text-gray-500">Lade Belegung …</p>;
  if (state === 'off') return <p className="p-4 text-gray-600">Der Belegungskalender ist zurzeit nicht verfügbar.</p>;
  if (state === 'error' || !data) return <p className="p-4 text-red-600">Die Belegung konnte nicht geladen werden. Bitte später erneut versuchen.</p>;

  const today = toISODateString(new Date());
  const firstMonth = today.slice(0, 7) >= toISODateString(month).slice(0, 7);

  const pick = (iso: string) => {
    setMessage(null);
    if (!checkIn || checkOut || iso <= checkIn) { setCheckIn(iso); setCheckOut(''); }
    else setCheckOut(iso);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!checkIn || !checkOut) return setMessage({ ok: false, text: 'Bitte An- und Abreise wählen.' });
    if (calculateNights(checkIn, checkOut) < data.min_nights) return setMessage({ ok: false, text: ERRORS.MIN_NIGHTS(data.min_nights) });
    if (!isRangeFree(data, houseId, checkIn, checkOut)) return setMessage({ ok: false, text: 'In diesem Zeitraum ist das Haus leider belegt.' });
    const success = { ok: true, text: 'Vielen Dank! Ihre Anfrage ist eingegangen. Sie ist noch keine Buchung, wir melden uns bei Ihnen.' };
    if (form.website) return setMessage(success); // unsichtbares Feld: nur Bots füllen es aus
    setBusy(true);
    const { error } = await api.rpc('submit_request', {
      p_house_id: houseId, p_check_in: checkIn, p_check_out: checkOut,
      p_last_name: form.last, p_first_name: form.first, p_email: form.email, p_phone: form.phone,
      p_guest_count: Number(form.guests), p_dog_count: Number(form.dogs), p_message: form.message
    });
    setBusy(false);
    if (error) {
      setMessage({ ok: false, text: error.code === 'P0001' ? error.message : 'Die Anfrage konnte nicht gesendet werden.' });
      void load();
    } else {
      setMessage(success);
      setForm(EMPTY); setCheckIn(''); setCheckOut('');
    }
  };

  const field = (key: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`f-${key}`} className="label">{label}</label>
      <input id={`f-${key}`} className="input" value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} {...props} />
    </div>
  );

  return (
    <main className="max-w-3xl mx-auto p-4 text-gray-900">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <label htmlFor="house" className="label">Ferienhaus</label>
          <select id="house" className="select" value={houseId} onChange={e => { setHouseId(Number(e.target.value)); setMessage(null); }}>
            {data.houses.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary disabled:opacity-40" disabled={firstMonth} aria-label="Vorheriger Monat"
            onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))}>‹</button>
          <button className="btn btn-secondary" aria-label="Nächster Monat"
            onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))}>›</button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        {[0, 1].map(offset => {
          const first = new Date(month.getFullYear(), month.getMonth() + offset, 1);
          const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
          return (
            <section key={offset}>
              <h2 className="font-semibold text-center mb-2">{LABELS.MONTHS[first.getMonth()]} {first.getFullYear()}</h2>
              <div className="grid grid-cols-7 gap-1 text-center text-sm">
                {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => <span key={d} className="text-xs text-gray-500">{d}</span>)}
                {Array.from({ length: (first.getDay() + 6) % 7 }, (_, i) => <span key={`x${i}`} />)}
                {Array.from({ length: count }, (_, i) => {
                  const iso = toISODateString(new Date(first.getFullYear(), first.getMonth(), i + 1));
                  const past = iso < today;
                  const taken = isBusy(data, houseId, iso);
                  const chosen = iso === checkIn || (checkOut !== '' && iso > checkIn && iso <= checkOut);
                  const label = `${i + 1}. ${LABELS.MONTHS[first.getMonth()]}: ${past ? 'vergangen' : taken ? 'belegt' : 'frei'}`;
                  const color = chosen ? 'bg-blue-600 text-white' : past ? 'text-gray-300' : taken ? 'bg-red-200 text-red-900 line-through' : 'bg-green-100 text-green-900';
                  return data.requests_enabled && !past
                    ? <button key={iso} type="button" aria-label={label} onClick={() => pick(iso)} className={`rounded py-1.5 ${color}`}>{i + 1}</button>
                    : <span key={iso} aria-label={label} className={`rounded py-1.5 ${color}`}>{i + 1}</span>;
                })}
              </div>
            </section>
          );
        })}
      </div>
      <p className="text-xs text-gray-600 mt-3">
        <span className="inline-block w-3 h-3 bg-green-100 border border-green-300 mr-1" />frei
        <span className="inline-block w-3 h-3 bg-red-200 border border-red-300 ml-3 mr-1" />belegt. Am Abreisetag ist eine neue Anreise möglich.
      </p>

      {data.requests_enabled && (
        <form onSubmit={submit} className="mt-6 border-t pt-4 space-y-4">
          <h2 className="font-semibold">Unverbindliche Anfrage</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="in" className="label">Anreise *</label>
              <input id="in" type="date" className="input" min={today} required value={checkIn} onChange={e => setCheckIn(e.target.value)} />
            </div>
            <div>
              <label htmlFor="out" className="label">Abreise *</label>
              <input id="out" type="date" className="input" min={checkIn || today} required value={checkOut} onChange={e => setCheckOut(e.target.value)} />
            </div>
            {field('first', 'Vorname', { autoComplete: 'given-name', maxLength: 100 })}
            {field('last', 'Nachname *', { autoComplete: 'family-name', required: true, maxLength: 100 })}
            {field('email', 'E-Mail *', { type: 'email', autoComplete: 'email', required: true, maxLength: 200 })}
            {field('phone', 'Telefon', { type: 'tel', autoComplete: 'tel', maxLength: 50 })}
            {field('guests', 'Personen', { type: 'number', min: 1, max: 20, required: true })}
            {field('dogs', 'Hunde', { type: 'number', min: 0, max: 10, required: true })}
          </div>
          <div>
            <label htmlFor="msg" className="label">Nachricht</label>
            <textarea id="msg" className="input" rows={3} maxLength={2000} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} />
          </div>
          <div className="hidden" aria-hidden="true">{field('website', 'Bitte leer lassen', { tabIndex: -1, autoComplete: 'off' })}</div>
          <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-50">Anfrage senden</button>
        </form>
      )}
      {message && <p role={message.ok ? 'status' : 'alert'} className={`mt-3 text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>{message.text}</p>}
    </main>
  );
}
