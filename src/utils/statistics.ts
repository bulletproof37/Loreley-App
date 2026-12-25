import { Booking, House, Statistics } from '../types';

// Branchenübliche Vollbelegung für Ferienhäuser: 100 Tage/Jahr
const ANNUAL_CAPACITY_DAYS = 100;

const day = (iso: string) => Date.parse(iso) / 86400000; // reines Datum = UTC, ganze Tage
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Kennzahlen je Haus. `to` ist exklusiv (wie ein Abreisetag). */
export function calculateStatistics(houses: House[], bookings: Booking[], from: string, to: string): Statistics {
  const rows = houses.map(house => {
    const relevant = bookings.filter(b => b.house_id === house.id && b.check_in < to && b.check_out > from);
    const occupied = new Set<number>();
    let nights = 0;
    let revenue = 0;
    let bookingCount = 0;
    for (const b of relevant) {
      const start = Math.max(day(b.check_in), day(from));
      const end = Math.min(day(b.check_out), day(to));
      nights += end - start;
      for (let d = start; d < end; d++) occupied.add(d);
      if (b.status === 'booking') {
        bookingCount++;
        revenue += b.total_price;
      }
    }
    return {
      house_id: house.id,
      house_name: house.name,
      overnight_stays: nights,
      booking_count: bookingCount,
      reservation_count: relevant.length - bookingCount,
      occupied_days: occupied.size,
      occupancy_rate: round1((occupied.size / ANNUAL_CAPACITY_DAYS) * 100),
      revenue
    };
  });
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  return {
    from,
    to,
    houses: rows,
    total: {
      overnight_stays: sum(r => r.overnight_stays),
      booking_count: sum(r => r.booking_count),
      reservation_count: sum(r => r.reservation_count),
      occupancy_rate: rows.length ? round1(sum(r => r.occupancy_rate) / rows.length) : 0,
      revenue: sum(r => r.revenue)
    }
  };
}
