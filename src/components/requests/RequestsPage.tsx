import { useState } from 'react';
import { BookingRequest, House } from '../../types';
import { acceptRequest, rejectRequest } from '../../lib/db';
import { notifyError } from '../../lib/notify';
import { formatDate, calculateNights } from '../../utils/dateUtils';

interface Props {
  requests: BookingRequest[];
  houses: House[];
  error: string | null;
  onChanged: () => void;
}

const STATUS = { new: 'Offen', accepted: 'Freigegeben', rejected: 'Abgelehnt' } as const;

export default function RequestsPage({ requests, houses, error, onChanged }: Props) {
  const [busy, setBusy] = useState(false);

  const decide = async (r: BookingRequest, action: (id: number) => Promise<void>) => {
    setBusy(true);
    try {
      await action(r.id);
    } catch (err) {
      notifyError(err);
    } finally {
      onChanged();
      setBusy(false);
    }
  };

  const sorted = [...requests].sort((a, b) => Number(b.status === 'new') - Number(a.status === 'new'));

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-2">Anfragen</h2>
      <p className="text-sm text-gray-600 mb-6">Eine Freigabe trägt die Anfrage als Reservierung ein. Der Gast wird dabei nicht automatisch benachrichtigt.</p>
      {error && <p role="alert" className="text-red-600 mb-4">{error}</p>}
      {!error && sorted.length === 0 && <p className="text-gray-500">Keine Anfragen vorhanden.</p>}
      <ul className="space-y-4">
        {sorted.map(r => {
          const nights = calculateNights(r.check_in, r.check_out);
          return (
            <li key={r.id} className="bg-white border border-gray-200 rounded-lg p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2 mb-2">
                <strong className="text-base">{houses.find(h => h.id === r.house_id)?.name}: {formatDate(r.check_in)} – {formatDate(r.check_out)} ({nights} Nächte)</strong>
                <span className="text-gray-500">{STATUS[r.status]} · {r.source}</span>
              </div>
              <p>{r.guest_first_name} {r.guest_last_name} · {r.guest_count ?? '?'} Personen · {r.dog_count} Hunde</p>
              <p className="text-gray-600">{[r.guest_email, r.guest_phone].filter(Boolean).join(' · ')}</p>
              {r.message && <p className="mt-2 whitespace-pre-wrap break-words bg-gray-50 rounded p-2">{r.message}</p>}
              {r.status === 'new' && (
                <div className="flex gap-2 mt-3">
                  <button disabled={busy} onClick={() => decide(r, acceptRequest)} className="btn btn-primary disabled:opacity-50">Freigeben</button>
                  <button disabled={busy} onClick={() => decide(r, rejectRequest)} className="btn btn-secondary disabled:opacity-50">Ablehnen</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
