import type { RijksApiError } from './errors';

export type SearchInput = {
  creator?: string | null;
  title?: string | null;
};

/** Normalized input: trimmed, inner whitespace collapsed, blank fields removed. */
export type SearchParams = {
  creator?: string;
  title?: string;
};

export type SearchPage = {
  total: number;
  ids: string[];
  nextPageToken: string | null;
};

export type Artwork = {
  id: string;
  objectNumber: string | null;
  title: string;
  artists: string[];
  date: { start: string | null; end: string | null };
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** English type of work, e.g. `painting`. */
  type: string | null;
  /** English label text from the museum; most objects have one, some do not. */
  description: string | null;
  material: string | null;
  /** `{height} × {width} cm`. */
  dimensions: string | null;
};

export type ArtworkResult =
  | { id: string; status: 'pending' }
  | { id: string; status: 'error'; error: RijksApiError; retry: () => void }
  | { id: string; status: 'success'; artwork: Artwork };

export type SearchStatus = 'idle' | 'pending' | 'error' | 'success';

/** What `useArtworkSearch` returns: the contract between the API layer and the UI. */
export type ArtworkSearch = {
  status: SearchStatus;
  /** Every loaded batch, in API order. */
  artworks: ArtworkResult[];
  /** `null` while idle or before the first response. */
  total: number | null;
  /** True only when the search succeeded with 0 results. */
  isEmpty: boolean;
  /** Set when the first search request failed (`status: 'error'`). */
  error: RijksApiError | null;
  /** Repeats the failed first search request. */
  retry: () => void;
  hasMore: boolean;
  /** Shows `PAGE_SIZE` more artworks; after `loadMoreError` it retries. */
  loadMore: () => void;
  isLoadingMore: boolean;
  loadMoreError: RijksApiError | null;
};

/** What Next leads to from the current card. */
export type NextArtwork =
  | { kind: 'link'; id: string }
  /** The card is the last one shown; more results exist. */
  | { kind: 'more' }
  | { kind: 'end' };

/** What `useArtworkNeighbors` returns: Previous / Next on the detail page. */
export type ArtworkNeighbors =
  /** The search is loading. */
  | { status: 'pending' }
  /** No search, a failed search, or the artwork is not among the shown cards. */
  | { status: 'absent' }
  | {
      status: 'ready';
      previousId: string | null;
      next: NextArtwork;
      /** Shows the next batch, like Load more; resolves with the next id, or `null` on failure. */
      loadNext: () => Promise<string | null>;
      isLoadingNext: boolean;
      loadNextError: RijksApiError | null;
    };

/** What `useSearchPreview` returns: a few results of a search, without paging. */
export type SearchPreview = {
  status: SearchStatus;
  artworks: ArtworkResult[];
};
