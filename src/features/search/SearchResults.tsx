import { useRef } from 'react';

import {
  PAGE_SIZE,
  type ArtworkResult,
  type ArtworkSearch,
} from '../../api/rijksmuseum';
import { ErrorMessage } from '../../components/collection/ErrorMessage';
import { getErrorMessage } from '../../components/collection/getErrorMessage';
import { Button } from '../../components/ui';
import { ArtworkCard, ArtworkCardSkeleton } from './ArtworkCard';

type SearchResultsProps = {
  search: ArtworkSearch;
  submittedTerm: string;
};

const GRID_CLASSES =
  'grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-x-14 sm:gap-y-6';

// Retry buttons leave the page while they retry, so focus moves to an element that stays.
const FOCUS_TARGET_CLASSES =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent';

const SKELETON_KEYS = Array.from(
  { length: PAGE_SIZE },
  (_, index) => `skeleton-${index}`
);

const EMPTY_TEXT = 'No results found. Try another search term.';

const formatCount = (count: number) => count.toLocaleString('en-US');

function getStatusText({ status, artworks, total, isEmpty }: ArtworkSearch) {
  if (isEmpty) return EMPTY_TEXT;
  if (status !== 'success' || total === null) return '';
  const noun = total === 1 ? 'result' : 'results';
  return `Showing ${formatCount(artworks.length)} of ${formatCount(total)} ${noun}`;
}

function SkeletonGrid() {
  return (
    <ul aria-busy className={GRID_CLASSES}>
      {SKELETON_KEYS.map((key) => (
        <li key={key}>
          <ArtworkCardSkeleton />
        </li>
      ))}
    </ul>
  );
}

type ResultItemProps = { result: ArtworkResult; searchTerm: string };

function ResultItem({ result, searchTerm }: ResultItemProps) {
  const itemRef = useRef<HTMLLIElement>(null);

  return (
    <li ref={itemRef} tabIndex={-1} className={FOCUS_TARGET_CLASSES}>
      <ArtworkCard
        result={result}
        searchTerm={searchTerm}
        onRetryStart={() => itemRef.current?.focus()}
      />
    </li>
  );
}

type ResultGridProps = Pick<ArtworkSearch, 'artworks'> & { searchTerm: string };

function ResultGrid({ artworks, searchTerm }: ResultGridProps) {
  return (
    <ul className={GRID_CLASSES}>
      {artworks.map((result) => (
        <ResultItem key={result.id} result={result} searchTerm={searchTerm} />
      ))}
    </ul>
  );
}

function LoadMore({
  loadMore,
  isLoadingMore,
  loadMoreError,
}: Pick<ArtworkSearch, 'loadMore' | 'isLoadingMore' | 'loadMoreError'>) {
  return (
    <div className="flex flex-col items-center gap-2">
      {loadMoreError && (
        <p role="alert" className="text-sm text-fg-muted">
          {getErrorMessage(loadMoreError)}
        </p>
      )}
      <Button pending={isLoadingMore} onClick={loadMore}>
        {isLoadingMore ? 'Loading…' : 'Load more'}
      </Button>
    </div>
  );
}

export function SearchResults({ search, submittedTerm }: SearchResultsProps) {
  const sectionRef = useRef<HTMLElement>(null);

  function retrySearch() {
    search.retry();
    sectionRef.current?.focus();
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Search results"
      tabIndex={-1}
      className={`flex flex-col gap-6 ${FOCUS_TARGET_CLASSES}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-fg pb-4">
        <h2 className="min-w-70 flex-1 text-[clamp(36px,4.2vw,64px)] leading-none font-extrabold tracking-tight wrap-break-word">
          {submittedTerm}
        </h2>
        <div className="flex items-center gap-2 font-mono text-xs text-fg-muted uppercase">
          <span aria-hidden className="size-2.5 bg-mark" />
          <p role="status">{getStatusText(search)}</p>
        </div>
      </div>
      {search.status === 'pending' && <SkeletonGrid />}
      {search.error && (
        <ErrorMessage error={search.error} onRetry={retrySearch} />
      )}
      {search.status === 'success' && !search.isEmpty && (
        <ResultGrid artworks={search.artworks} searchTerm={submittedTerm} />
      )}
      {search.hasMore && (
        <LoadMore
          loadMore={search.loadMore}
          isLoadingMore={search.isLoadingMore}
          loadMoreError={search.loadMoreError}
        />
      )}
    </section>
  );
}
