import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';

/**
 * Makes sure a trip's destination details, forecast and holidays are in the catalog
 * (live mode: one getDestination call, remembered for 5 minutes). Trip screens use this
 * for rainy-day and holiday warnings. In sample mode the catalog already has them.
 */
export function useTripLiveData(destinationId: string | undefined) {
  useRemote(destinationId ? `destination|${destinationId}` : null, (o) => Remote.destinationDetails(destinationId!, o), () => null);
}
