import { useEffect } from 'react';
import {
  infiniteQueryOptions,
  queryOptions,
  skipToken,
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseInfiniteQueryResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import { fetchArtwork, fetchLinkedArt, type FetchEntity } from './artwork';
import { PAGE_SIZE } from './constants';
import { normalizeSearchInput } from './normalize';
import {
  getNeighbors,
  getVisibleIds,
  hasMoreResults,
  needsNextApiPage,
} from './pagination';
import { searchCollection } from './search';
import type {
  Artwork,
  ArtworkNeighbors,
  ArtworkResult,
  ArtworkSearch,
  NextArtwork,
  SearchInput,
  SearchParams,
  SearchPreview,
  SearchStatus,
} from './types';

// Collection records rarely change, so resolved artworks and entities never go stale.
const COLLECTION_STALE_TIME = Infinity;

export const rijksQueryKeys = {
  all: ['rijksmuseum'] as const,
  search: (params: SearchParams | null) =>
    [...rijksQueryKeys.all, 'search', params] as const,
  artwork: (id: string) => [...rijksQueryKeys.all, 'artwork', id] as const,
  visibleCount: (params: SearchParams | null) =>
    [...rijksQueryKeys.all, 'visible-count', params] as const,
  entity: (id: string) => [...rijksQueryKeys.all, 'entity', id] as const,
};

// Linked entities are shared across artworks (one artist, many works), so they get their own
// cache entry and their own signal: one artwork cancelling must not cancel a shared request.
const createEntityFetcher =
  (queryClient: QueryClient): FetchEntity =>
  (url) =>
    queryClient.fetchQuery({
      queryKey: rijksQueryKeys.entity(url),
      queryFn: ({ signal }) => fetchLinkedArt(url, signal),
      staleTime: COLLECTION_STALE_TIME,
    });

export const artworkQueryOptions = (queryClient: QueryClient, id: string) =>
  queryOptions({
    queryKey: rijksQueryKeys.artwork(id),
    queryFn: ({ signal }) =>
      fetchArtwork(id, {
        signal,
        fetchEntity: createEntityFetcher(queryClient),
      }),
    staleTime: COLLECTION_STALE_TIME,
  });

/** `null` (an id that cannot exist) sends no request and stays pending. */
export function useArtwork(id: string | null) {
  const queryClient = useQueryClient();
  return useQuery({
    ...artworkQueryOptions(queryClient, id ?? ''),
    ...(id === null && { queryFn: skipToken }),
  });
}

export const searchQueryOptions = (params: SearchParams | null) =>
  infiniteQueryOptions({
    queryKey: rijksQueryKeys.search(params),
    queryFn: params
      ? ({ pageParam, signal }) => searchCollection(params, pageParam, signal)
      : skipToken,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextPageToken ?? undefined,
  });

function toArtworkResult(
  id: string,
  query: UseQueryResult<Artwork>
): ArtworkResult {
  if (query.isSuccess) return { id, status: 'success', artwork: query.data };
  if (query.isError) {
    return {
      id,
      status: 'error',
      error: query.error,
      retry: () => void query.refetch(),
    };
  }
  return { id, status: 'pending' };
}

type SearchQueryState = Pick<
  UseInfiniteQueryResult,
  'status' | 'isError' | 'data'
>;

function toSearchStatus(
  hasParams: boolean,
  search: SearchQueryState
): SearchStatus {
  if (!hasParams) return 'idle';
  // A failed next page or background refetch keeps the results already loaded.
  if (search.isError && search.data) return 'success';
  return search.status;
}

// How many artworks each search shows. Kept in the query cache, not component state, so the
// count outlives the results page (the detail page grows it, Back shows it) and a reload, with
// a new cache, starts from the first batch again. Never fetched, never stale, never collected.
function useVisibleBatch(params: SearchParams | null) {
  const queryClient = useQueryClient();
  const queryKey = rijksQueryKeys.visibleCount(params);
  const { data: visibleCount = PAGE_SIZE } = useQuery({
    queryKey,
    queryFn: skipToken,
    initialData: PAGE_SIZE,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const nextCount = visibleCount + PAGE_SIZE;
  const showNextBatch = () => queryClient.setQueryData(queryKey, nextCount);

  return { visibleCount, nextCount, showNextBatch };
}

// The ids a search shows, and how to show more. Shared by the results list and the detail
// page's Previous / Next, which needs the ids but not the artworks behind them.
function useSearchList(params: SearchParams | null) {
  const queryClient = useQueryClient();
  const search = useInfiniteQuery(searchQueryOptions(params));
  const { visibleCount, nextCount, showNextBatch } = useVisibleBatch(params);
  const pages = search.data?.pages ?? [];
  const hasMore = hasMoreResults(pages, visibleCount);
  // Read live: `search.isFetching` is not read while rendering, so React Query does not update it.
  const isSearchFetching = () =>
    queryClient.isFetching({ queryKey: rijksQueryKeys.search(params) }) > 0;

  /** Shows the next batch; resolves with the loaded pages, or `null` when nothing was added. */
  async function loadMore() {
    if (!hasMore) return null;
    let loadedPages = pages;
    if (needsNextApiPage(pages, nextCount)) {
      // A page or a refetch is already loading; a second fetch would not add a page.
      if (isSearchFetching()) return null;
      const result = await search.fetchNextPage({ cancelRefetch: false });
      if (!result.data || result.isError) return null;
      loadedPages = result.data.pages;
    }
    showNextBatch();
    return loadedPages;
  }

  return {
    search,
    pages,
    visibleIds: getVisibleIds(pages, visibleCount),
    hasMore,
    loadMore,
  };
}

export function useArtworkSearch(input: SearchInput): ArtworkSearch {
  const params = normalizeSearchInput(input);
  const queryClient = useQueryClient();
  const { search, pages, visibleIds, hasMore, loadMore } =
    useSearchList(params);
  const artworkQueries = useQueries({
    queries: visibleIds.map((id) => artworkQueryOptions(queryClient, id)),
  });
  const total = pages[0]?.total ?? null;
  const status = toSearchStatus(params !== null, search);

  return {
    status,
    artworks: visibleIds.map((id, index) =>
      toArtworkResult(id, artworkQueries[index])
    ),
    total,
    isEmpty: status === 'success' && total === 0,
    error: status === 'error' ? search.error : null,
    retry: () => void search.refetch(),
    hasMore,
    loadMore: () => void loadMore(),
    isLoadingMore: search.isFetchingNextPage,
    loadMoreError: search.isFetchNextPageError ? search.error : null,
  };
}

function toNextArtwork(nextId: string | null, hasMore: boolean): NextArtwork {
  if (nextId) return { kind: 'link', id: nextId };
  return hasMore ? { kind: 'more' } : { kind: 'end' };
}

/**
 * Previous / Next for the artwork `id`, in the order of the results for `searchTerm`. Uses the
 * shown cards only: Next past the last one shows one more batch, as Load more does.
 */
export function useArtworkNeighbors(
  searchTerm: string | undefined,
  id: string
): ArtworkNeighbors {
  const params = normalizeSearchInput({ creator: searchTerm });
  const queryClient = useQueryClient();
  const { search, visibleIds, hasMore, loadMore } = useSearchList(params);
  const { index, previousId, nextId } = getNeighbors(visibleIds, id);

  useEffect(() => {
    for (const neighborId of [previousId, nextId]) {
      if (neighborId) {
        void queryClient.prefetchQuery(
          artworkQueryOptions(queryClient, neighborId)
        );
      }
    }
  }, [queryClient, previousId, nextId]);

  if (params && search.isPending) return { status: 'pending' };
  if (index === -1) return { status: 'absent' };

  async function loadNext() {
    const pages = await loadMore();
    return pages?.flatMap((page) => page.ids)[index + 1] ?? null;
  }

  return {
    status: 'ready',
    previousId,
    next: toNextArtwork(nextId, hasMore),
    loadNext,
    isLoadingNext: search.isFetchingNextPage,
    loadNextError: search.isFetchNextPageError ? search.error : null,
  };
}

type SearchPreviewOptions = { limit: number; excludeId?: string };

/**
 * The first `limit` results of a search, without `excludeId` (e.g. "more by this artist").
 * Shares the search cache with the results list, but loads only the artworks it returns.
 */
export function useSearchPreview(
  input: SearchInput,
  { limit, excludeId }: SearchPreviewOptions
): SearchPreview {
  const params = normalizeSearchInput(input);
  const queryClient = useQueryClient();
  const search = useInfiniteQuery(searchQueryOptions(params));
  const ids = (search.data?.pages[0]?.ids ?? [])
    .filter((id) => id !== excludeId)
    .slice(0, limit);
  const artworkQueries = useQueries({
    queries: ids.map((id) => artworkQueryOptions(queryClient, id)),
  });

  return {
    status: toSearchStatus(params !== null, search),
    artworks: ids.map((id, index) =>
      toArtworkResult(id, artworkQueries[index])
    ),
  };
}
