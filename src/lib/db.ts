import { supabase } from './supabase';
import { ERRORS } from '../utils/constants';
import {
  Block, BlockInput, Booking, BookingInput, BookingRequest, House, Settings
} from '../types';

interface DbError { message: string; code?: string }

/** Übersetzt Datenbankfehler in verständliche Meldungen */
export function toError(error: DbError): Error {
  if (error.code === '23P01') return new Error(ERRORS.OVERLAP);
  if (error.code === 'P0001') return new Error(error.message); // eigene, deutsche Meldung
  if (error.code === '42501' || error.code === 'PGRST301' || error.code === 'PGRST303') {
    return new Error('Kein Zugriff. Bitte neu anmelden.');
  }
  if (/fetch|network/i.test(error.message)) return new Error(ERRORS.NETWORK_ERROR);
  return new Error(`${ERRORS.SAVE_ERROR}: ${error.message}`);
}

const PAGE = 1000; // Die API liefert höchstens 1000 Zeilen pro Abfrage

type Page<T> = PromiseLike<{ data: T[] | null; error: DbError | null }>;

async function all<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw toError(error);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

// ── Häuser ───────────────────────────────────────────────
export const listHouses = () => all<House>((a, b) =>
  supabase.from('houses').select('*').order('sort_order').order('id').range(a, b));

// ── Buchungen ────────────────────────────────────────────
/** Alle Buchungen, die das Jahr berühren */
export const listBookings = (year: number) => all<Booking>((a, b) =>
  supabase.from('bookings').select('*')
    .lte('check_in', `${year}-12-31`).gte('check_out', `${year}-01-01`)
    .order('check_in').order('id').range(a, b));

// Leere Felder ausdrücklich als null senden, sonst bliebe der alte Wert stehen.
const bookingRow = (b: BookingInput) => ({
  house_id: b.house_id,
  status: b.status,
  check_in: b.check_in,
  check_out: b.check_out,
  guest_last_name: b.guest_last_name,
  guest_first_name: b.guest_first_name,
  guest_email: b.guest_email || null,
  guest_phone: b.guest_phone,
  guest_street: b.guest_street || null,
  guest_zip: b.guest_zip || null,
  guest_city: b.guest_city || null,
  guest_count: b.guest_count || null,
  dog_count: b.dog_count || 0,
  price_per_night: b.price_per_night,
  notes: b.notes || null,
  deposit_received: b.deposit_received ?? false,
  payment_received: b.payment_received ?? false
});

export async function createBooking(input: BookingInput): Promise<Booking> {
  const { data, error } = await supabase.from('bookings').insert(bookingRow(input)).select().single();
  if (error) throw toError(error);
  return data as Booking;
}

/** Speichert nur, wenn die Buchung seit dem Öffnen unverändert ist */
export async function updateBooking(id: number, version: number, input: BookingInput): Promise<Booking> {
  const { data, error } = await supabase.from('bookings').update(bookingRow(input))
    .eq('id', id).eq('version', version).select();
  if (error) throw toError(error);
  if (!data?.length) throw new Error(ERRORS.CONFLICT);
  return data[0] as Booking;
}

export async function deleteBooking(id: number, version: number): Promise<void> {
  const { data, error } = await supabase.from('bookings').delete()
    .eq('id', id).eq('version', version).select('id');
  if (error) throw toError(error);
  if (!data?.length) throw new Error(ERRORS.CONFLICT);
}

// ── Sperrzeiten ──────────────────────────────────────────
export const listBlocks = (year: number) => all<Block>((a, b) =>
  supabase.from('blocks').select('*')
    .lte('date_from', `${year}-12-31`).gt('date_to', `${year}-01-01`)
    .order('date_from').order('id').range(a, b));

export async function createBlock(input: BlockInput): Promise<Block> {
  const { data, error } = await supabase.from('blocks').insert(input).select().single();
  if (error) throw toError(error);
  return data as Block;
}

export async function updateBlock(id: number, input: BlockInput): Promise<Block> {
  const { data, error } = await supabase.from('blocks').update(input).eq('id', id).select();
  if (error) throw toError(error);
  if (!data?.length) throw new Error(ERRORS.CONFLICT);
  return data[0] as Block;
}

export async function deleteBlock(id: number): Promise<void> {
  const { data, error } = await supabase.from('blocks').delete().eq('id', id).select('id');
  if (error) throw toError(error);
  if (!data?.length) throw new Error(ERRORS.CONFLICT);
}

// ── Einstellungen ────────────────────────────────────────
const NUMERIC_SETTINGS = ['surcharge_first_night', 'price_per_dog_night', 'min_nights'];

export async function loadSettings(): Promise<Partial<Settings>> {
  const { data, error } = await supabase.from('settings').select('key, value');
  if (error) throw toError(error);
  return Object.fromEntries((data ?? []).map(({ key, value }) =>
    [key, NUMERIC_SETTINGS.includes(key) ? Number(value) : value]));
}

export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  const rows = Object.entries(settings).map(([key, value]) => ({ key, value: String(value ?? '') }));
  const { error } = await supabase.from('settings').upsert(rows);
  if (error) throw toError(error);
}

// ── Anfragen ─────────────────────────────────────────────
export const listRequests = () => all<BookingRequest>((a, b) =>
  supabase.from('requests').select('*').order('created_at', { ascending: false }).order('id').range(a, b));

export async function acceptRequest(id: number): Promise<void> {
  const { error } = await supabase.rpc('accept_request', { p_id: id });
  if (error) throw toError(error);
}

export async function rejectRequest(id: number): Promise<void> {
  const { data, error } = await supabase.from('requests')
    .update({ status: 'rejected', decided_at: new Date().toISOString() })
    .eq('id', id).eq('status', 'new').select('id');
  if (error) throw toError(error);
  if (!data?.length) throw new Error('Die Anfrage wurde bereits bearbeitet.');
}

// ── Komplettexport ───────────────────────────────────────
export async function exportAll(): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = { exported_at: new Date().toISOString() };
  for (const table of ['houses', 'bookings', 'blocks', 'requests', 'settings']) {
    result[table] = await all<unknown>((a, b) =>
      supabase.from(table).select('*').order(table === 'settings' ? 'key' : 'id').range(a, b));
  }
  return result;
}
