import { Booking } from '../types';
import { toISODateString } from './dateUtils';

/** Volle Tage nach dem Erstellungstag, in denen die Zahlung eingehen darf. Am Tag danach ist sie überfällig. */
export const PAYMENT_DAYS = 4;

type PaymentFields = Pick<Booking, 'status' | 'deposit_received' | 'payment_received' | 'created_at'>;

/** Reservierung ohne Gesamtzahlung: am 5. Tag nach dem Erstellungstag überfällig (z. B. erstellt am 1., überfällig ab dem 6.) */
export function isPaymentOverdue(b: PaymentFields, today = new Date()): boolean {
  if (b.status !== 'reservation' || b.payment_received || !b.created_at) return false;
  const created = new Date(b.created_at);
  const due = new Date(created.getFullYear(), created.getMonth(), created.getDate() + PAYMENT_DAYS + 1);
  return toISODateString(today) >= toISODateString(due);
}

/** Bisher ist nur die Anzahlung eingegangen */
export function isDepositOnly(b: PaymentFields): boolean {
  return b.deposit_received && !b.payment_received;
}
