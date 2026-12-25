import { listHouses } from '../lib/db';
import { useLive } from './useLive';

export function useHouses() {
  const { items: houses, loading, error } = useLive(listHouses);
  return { houses, loading, error };
}
