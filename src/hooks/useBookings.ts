import { useCallback } from 'react';
import { Booking, BookingInput } from '../types';
import * as db from '../lib/db';
import { notifyError } from '../lib/notify';
import { useLive } from './useLive';

export function useBookings(year: number) {
  const { items: bookings, loading, error, refetch } = useLive(useCallback(() => db.listBookings(year), [year]));

  const createBooking = useCallback(async (input: BookingInput): Promise<Booking | null> => {
    try {
      const created = await db.createBooking(input);
      await refetch();
      return created;
    } catch (err) {
      notifyError(err);
      return null;
    }
  }, [refetch]);

  /** `original` ist der Stand beim Öffnen des Dialogs */
  const updateBooking = useCallback(async (original: Booking, input: BookingInput): Promise<Booking | null> => {
    try {
      const updated = await db.updateBooking(original.id, original.version, input);
      await refetch();
      return updated;
    } catch (err) {
      notifyError(err);
      void refetch();
      return null;
    }
  }, [refetch]);

  const deleteBooking = useCallback(async (original: Booking): Promise<boolean> => {
    try {
      await db.deleteBooking(original.id, original.version);
      await refetch();
      return true;
    } catch (err) {
      notifyError(err);
      void refetch();
      return false;
    }
  }, [refetch]);

  return { bookings, loading, error, refetch, createBooking, updateBooking, deleteBooking };
}
