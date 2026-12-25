import { listRequests } from '../lib/db';
import { useLive } from './useLive';

export function useRequests() {
  const { items: requests, loading, error, refetch } = useLive(listRequests);
  return { requests, loading, error, refetch };
}
