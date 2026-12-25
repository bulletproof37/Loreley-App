import { useState, useEffect, useCallback } from 'react';
import { Settings } from '../types';
import { loadSettings, saveSettings } from '../lib/db';
import { notifyError } from '../lib/notify';
import { DEFAULTS } from '../utils/constants';

const defaultSettings: Settings = {
  company_name: '',
  company_contact: 'Svenja Bahl',
  company_address: '',
  company_zip: '',
  company_city: '',
  company_phone: '',
  company_mobile: '',
  company_email: '',
  surcharge_first_night: DEFAULTS.SURCHARGE_FIRST_NIGHT,
  price_per_dog_night: DEFAULTS.PRICE_PER_DOG_NIGHT,
  min_nights: DEFAULTS.MIN_NIGHTS,
  bank_holder: '',
  bank_iban: '',
  bank_bic: '',
  bank_name: ''
};

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setSettings({ ...defaultSettings, ...await loadSettings() });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refetch(); }, [refetch]);

  const updateSettings = useCallback(async (data: Partial<Settings>): Promise<boolean> => {
    try {
      await saveSettings(data);
      await refetch();
      return true;
    } catch (err) {
      notifyError(err);
      return false;
    }
  }, [refetch]);

  return { settings, loading, error, updateSettings };
}
