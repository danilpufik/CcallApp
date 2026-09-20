import { useQuery } from '@tanstack/react-query';

import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { searchProductsByName } from '@/lib/open-food-facts';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 500;

export function useProductSearch(query: string) {
  const debouncedQuery = useDebouncedValue(query.trim(), DEBOUNCE_MS);

  return useQuery({
    queryKey: ['off-search', debouncedQuery],
    queryFn: () => searchProductsByName(debouncedQuery),
    enabled: debouncedQuery.length >= MIN_QUERY_LENGTH,
  });
}
