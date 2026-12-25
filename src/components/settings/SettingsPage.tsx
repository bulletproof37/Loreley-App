import { useState, useEffect } from 'react';
import { Settings } from '../../types';
import SecuritySection from './SecuritySection';

interface Props {
  settings: Settings;
  loading: boolean;
  updateSettings: (data: Partial<Settings>) => Promise<boolean>;
}

export default function SettingsPage({ settings, loading, updateSettings }: Props) {
  const [form, setForm] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleChange = (field: keyof Settings, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setSaved(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const ok = await updateSettings(form);
    setSaving(false);
    if (ok) {
      setSaved(true);
    } else {
      setError('Fehler beim Speichern der Einstellungen');
    }
  };

  if (loading) {
    return <div className="p-8 text-gray-500">Lade Einstellungen...</div>;
  }

  const inputClass = 'w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1';

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Einstellungen</h2>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Firmendaten */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Firmendaten</h3>
          <div className="space-y-4">
            <div>
              <label htmlFor="st-1" className={labelClass}>Firmenname</label>
              <input id="st-1"
                type="text"
                className={inputClass}
                value={form.company_name}
                onChange={e => handleChange('company_name', e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="st-11" className={labelClass}>Ansprechpartnerin (für die PDFs)</label>
              <input id="st-11"
                type="text"
                className={inputClass}
                value={form.company_contact}
                onChange={e => handleChange('company_contact', e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="st-2" className={labelClass}>Straße</label>
              <input id="st-2"
                type="text"
                className={inputClass}
                value={form.company_address}
                onChange={e => handleChange('company_address', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="st-3" className={labelClass}>PLZ</label>
                <input id="st-3"
                  type="text"
                  className={inputClass}
                  value={form.company_zip}
                  onChange={e => handleChange('company_zip', e.target.value)}
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="st-4" className={labelClass}>Ort</label>
                <input id="st-4"
                  type="text"
                  className={inputClass}
                  value={form.company_city}
                  onChange={e => handleChange('company_city', e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-5" className={labelClass}>Telefon</label>
                <input id="st-5"
                  type="text"
                  className={inputClass}
                  value={form.company_phone}
                  onChange={e => handleChange('company_phone', e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="st-6" className={labelClass}>Mobil</label>
                <input id="st-6"
                  type="text"
                  className={inputClass}
                  value={form.company_mobile}
                  onChange={e => handleChange('company_mobile', e.target.value)}
                />
              </div>
            </div>
            <div>
              <label htmlFor="st-7" className={labelClass}>E-Mail</label>
              <input id="st-7"
                type="email"
                className={inputClass}
                value={form.company_email}
                onChange={e => handleChange('company_email', e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Bankverbindung */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Bankverbindung (für die PDFs)</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {([['bank_holder', 'Kontoinhaber'], ['bank_iban', 'IBAN'], ['bank_bic', 'BIC'], ['bank_name', 'Bank']] as const).map(([field, label]) => (
              <div key={field}>
                <label htmlFor={field} className={labelClass}>{label}</label>
                <input id={field} type="text" className={inputClass} value={form[field]}
                  onChange={e => handleChange(field, e.target.value)} />
              </div>
            ))}
          </div>
        </div>

        {/* Standardwerte */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h3 className="text-base font-semibold text-gray-800 mb-4">Standardwerte</h3>
          <div className="space-y-4">
            <div>
              <label htmlFor="st-8" className={labelClass}>Aufpreis erste Nacht (€)</label>
              <input id="st-8"
                type="number"
                step="0.01"
                min="0"
                className={inputClass}
                value={form.surcharge_first_night}
                onChange={e => handleChange('surcharge_first_night', parseFloat(e.target.value) || 0)}
              />
            </div>
            <div>
              <label htmlFor="st-9" className={labelClass}>Preis pro Hund/Nacht (€)</label>
              <input id="st-9"
                type="number"
                step="0.01"
                min="0"
                className={inputClass}
                value={form.price_per_dog_night}
                onChange={e => handleChange('price_per_dog_night', parseFloat(e.target.value) || 0)}
              />
            </div>
            <div>
              <label htmlFor="st-10" className={labelClass}>Mindestaufenthalt (Nächte)</label>
              <input id="st-10"
                type="number"
                step="1"
                min="1"
                className={inputClass}
                value={form.min_nights}
                onChange={e => handleChange('min_nights', parseInt(e.target.value) || 1)}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between">
          <div>
            {saved && (
              <span className="text-green-600 text-sm font-medium">Einstellungen gespeichert.</span>
            )}
            {error && (
              <span className="text-red-500 text-sm">{error}</span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Speichern...' : 'Speichern'}
          </button>
        </div>
      </form>

      <SecuritySection />
    </div>
  );
}
