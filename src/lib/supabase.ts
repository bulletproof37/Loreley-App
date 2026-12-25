import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;

export const isConfigured = Boolean(url && key);

// Der Schlüssel ist öffentlich und gibt allein keine Daten frei:
// Den Schutz übernehmen Anmeldung und Zugriffsregeln der Datenbank.
export const supabase = createClient(url || 'http://localhost', key || 'nicht-konfiguriert', {
  auth: { flowType: 'pkce' }
});
