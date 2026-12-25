import { describe, expect, it } from 'vitest';
import { calculateStatistics } from '../src/utils/statistics';
import { validateBooking } from '../src/utils/validation';
import { isBusy, isRangeFree } from '../src/public/availability';
import { housePrice } from '../src/utils/pricing';
import { isDepositOnly, isPaymentOverdue } from '../src/utils/payment';
import { getSpecialDayName, isGreyDay } from '../src/utils/holidays';
import type { Block, Booking, House } from '../src/types';

const house: House = { id: 1, name: 'Testhaus', price_per_night: 80, sort_order: 1 };
const booking = (o: Partial<Booking>): Booking => ({
  id: 1, house_id: 1, status: 'booking', check_in: '2026-03-27', check_out: '2026-04-03',
  guest_last_name: 'Test', guest_first_name: '', guest_phone: '', dog_count: 0, price_per_night: 80,
  surcharge_first_night: 35, price_per_dog_night: 5, total_price: 595, deposit_received: false,
  payment_received: false, created_at: '', updated_at: '', version: 1, ...o
});

describe('Statistik', () => {
  it('zählt Nächte auch über die Zeitumstellung richtig', () => {
    const s = calculateStatistics([house], [booking({})], '2026-01-01', '2026-12-31');
    expect(s.houses[0]).toMatchObject({ overnight_stays: 7, occupied_days: 7, occupancy_rate: 7, revenue: 595 });
  });
  it('zählt nur Nächte im Zeitraum und Reservierungen nicht als Umsatz', () => {
    const s = calculateStatistics([house], [booking({ status: 'reservation', check_in: '2025-12-30', check_out: '2026-01-03' })], '2026-01-01', '2026-12-31');
    expect(s.total).toMatchObject({ overnight_stays: 2, booking_count: 0, reservation_count: 1, revenue: 0 });
  });
});

describe('Prüfung von Buchungen', () => {
  const block: Block = { id: 1, house_id: 1, date_from: '2026-03-27', date_to: '2026-03-28', description: '', created_at: '' };
  it('erlaubt Anreise am Abreisetag, aber keine Überschneidung', () => {
    const input = { house_id: 1, status: 'booking' as const, guest_last_name: 'Neu' };
    expect(validateBooking({ ...input, check_in: '2026-04-03', check_out: '2026-04-05' }, [booking({})])).toEqual([]);
    expect(validateBooking({ ...input, check_in: '2026-04-02', check_out: '2026-04-05' }, [booking({})])).toHaveLength(1);
  });
  it('lässt Bestandsbuchungen mit Sperrzeit bearbeiten, solange das Datum bleibt', () => {
    const b = booking({});
    expect(validateBooking(b, [b], b.id, 2, [block], b)).toEqual([]);
    expect(validateBooking({ ...b, check_out: '2026-04-04' }, [b], b.id, 2, [block], b)).toHaveLength(1);
  });
});

describe('Öffentlicher Kalender', () => {
  const a = { requests_enabled: true, min_nights: 2, houses: [house], busy: [{ house_id: 1, from: '2026-05-01', to: '2026-05-04' }] };
  it('zeigt den Abreisetag als frei', () => {
    expect(isBusy(a, 1, '2026-05-03')).toBe(true);
    expect(isBusy(a, 1, '2026-05-04')).toBe(false);
    expect(isRangeFree(a, 1, '2026-05-04', '2026-05-06')).toBe(true);
    expect(isRangeFree(a, 1, '2026-04-29', '2026-05-02')).toBe(false);
  });
});

describe('Preise nach Anreisedatum', () => {
  const h = { ...house, next_price_per_night: 85, next_price_from: '2027-01-01' };
  it('nimmt den neuen Preis erst für Anreisen ab dem Stichtag', () => {
    expect(housePrice(h, '2026-12-31')).toBe(80);
    expect(housePrice(h, '2027-01-01')).toBe(85);
    expect(housePrice(h)).toBe(80);
    expect(housePrice(house, '2027-05-01')).toBe(80);
  });
});

describe('Zahlungsstatus', () => {
  const r = booking({ status: 'reservation', created_at: new Date(2026, 2, 27, 23, 30).toISOString() });
  it('meldet erst nach vier vollen Tagen', () => {
    expect(isPaymentOverdue(r, new Date(2026, 2, 31, 23, 59))).toBe(false);
    expect(isPaymentOverdue(r, new Date(2026, 3, 1, 0, 1))).toBe(true);
  });
  it('gilt nur für Reservierungen ohne Gesamtzahlung', () => {
    const later = new Date(2026, 5, 1);
    expect(isPaymentOverdue({ ...r, deposit_received: true }, later)).toBe(true);
    expect(isPaymentOverdue({ ...r, payment_received: true }, later)).toBe(false);
    expect(isPaymentOverdue({ ...r, status: 'booking' }, later)).toBe(false);
  });
  it('erkennt reine Anzahlungen', () => {
    expect(isDepositOnly(booking({ deposit_received: true }))).toBe(true);
    expect(isDepositOnly(booking({ deposit_received: true, payment_received: true }))).toBe(false);
  });
});

describe('Feiertage und Ferien in Rheinland-Pfalz', () => {
  it('benennt Feiertage und Ferien einschließlich Randtagen', () => {
    expect(getSpecialDayName(new Date(2027, 4, 27))).toBe('Fronleichnam');
    expect(getSpecialDayName(new Date(2027, 2, 26))).toBe('Karfreitag, Osterferien');
    expect(getSpecialDayName(new Date(2027, 7, 6))).toBe('Sommerferien');
    expect(getSpecialDayName(new Date(2027, 0, 8))).toBe('Weihnachtsferien');
  });
  it('hinterlegt nur Wochenenden und Feiertage grau, Ferientage nicht', () => {
    expect(isGreyDay(new Date(2027, 2, 24))).toBe(false); // Mittwoch in den Osterferien
    expect(isGreyDay(new Date(2027, 2, 26))).toBe(true);  // Karfreitag
    expect(isGreyDay(new Date(2027, 2, 27))).toBe(true);  // Samstag
  });
});
