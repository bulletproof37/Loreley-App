export interface Availability {
  requests_enabled: boolean;
  min_nights: number;
  houses: { id: number; name: string }[];
  busy: { house_id: number; from: string; to: string }[]; // to = Abreisetag (wieder frei)
}

/** Ist die Nacht, die an diesem Tag beginnt, belegt? */
export function isBusy(a: Availability, houseId: number, iso: string): boolean {
  return a.busy.some(b => b.house_id === houseId && b.from <= iso && iso < b.to);
}

export function isRangeFree(a: Availability, houseId: number, checkIn: string, checkOut: string): boolean {
  return !a.busy.some(b => b.house_id === houseId && b.from < checkOut && b.to > checkIn);
}
