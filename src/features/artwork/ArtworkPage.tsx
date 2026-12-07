import { useParams, useSearch } from '@tanstack/react-router';

import {
  fromShortId,
  isNotFoundError,
  useArtwork,
  useArtworkNeighbors,
} from '../../api/rijksmuseum';
import { ErrorMessage } from '../../components/collection/ErrorMessage';
import { Layout } from '../../components/layout/Layout';
import { NotFoundPage } from '../../components/layout/NotFoundPage';
import { useDocumentTitle } from '../../components/layout/useDocumentTitle';
import { usePageHeading } from '../../components/layout/usePageHeading';
import { ArtworkFacts } from './ArtworkFacts';
import { PagerArrow, PagerBar, PagerError } from './ArtworkPager';
import { ArtworkStage } from './ArtworkStage';
import { MoreByArtist } from './MoreByArtist';

const NOT_FOUND_TITLE = 'Artwork not found';
const SKELETON_BAR_CLASSES = 'bg-bg-subtle motion-safe:animate-pulse';

function ArtworkSkeleton() {
  return (
    <div
      aria-label="Loading artwork"
      aria-busy
      className="mx-auto flex w-full max-w-[1360px] flex-col gap-4 px-4 pt-7 pb-10 sm:px-6 sm:pt-14 sm:pb-24"
    >
      <div className={`h-4 w-40 ${SKELETON_BAR_CLASSES}`} />
      <div className={`h-12 w-3/4 sm:h-20 ${SKELETON_BAR_CLASSES}`} />
      <div className={`h-6 w-56 ${SKELETON_BAR_CLASSES}`} />
    </div>
  );
}

export function ArtworkPage() {
  const { id } = useParams({ from: '/artworks/$id' });
  const { q } = useSearch({ from: '/artworks/$id' });
  const artworkId = fromShortId(id);
  const { data: artwork, error, status, refetch } = useArtwork(artworkId);
  const headingRef = usePageHeading(status !== 'pending');
  const isNotFound = !artworkId || isNotFoundError(error);
  const neighbors = useArtworkNeighbors(
    isNotFound ? undefined : q,
    artworkId ?? ''
  );
  // Shown while the search loads (disabled) and when the artwork is among the shown cards.
  const pagerQ = q && neighbors.status !== 'absent' ? q : null;
  // Set here, not only in NotFoundPage: this page's effect runs after its child's.
  useDocumentTitle(isNotFound ? NOT_FOUND_TITLE : artwork?.title);

  if (isNotFound) {
    return (
      <NotFoundPage
        title={NOT_FOUND_TITLE}
        message="The collection has no artwork with this id."
        q={q}
      />
    );
  }

  return (
    <Layout hideHeaderOnPhone>
      <ArtworkStage
        artwork={artwork}
        q={q}
        isLoading={status === 'pending'}
        previousControl={
          pagerQ ? (
            <PagerArrow neighbors={neighbors} q={pagerQ} direction="previous" />
          ) : null
        }
        nextControl={
          pagerQ ? (
            <PagerArrow neighbors={neighbors} q={pagerQ} direction="next" />
          ) : null
        }
      />
      <PagerError neighbors={neighbors} />
      {status === 'pending' ? <ArtworkSkeleton /> : null}
      {status === 'error' ? (
        <div className="mx-auto w-full max-w-[1360px] px-4 pt-14 sm:px-6">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-center text-3xl font-extrabold tracking-tight outline-none"
          >
            This artwork could not be loaded
          </h1>
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        </div>
      ) : null}
      {artwork ? (
        <ArtworkFacts artwork={artwork} headingRef={headingRef} />
      ) : null}
      {artwork && !q ? <MoreByArtist artwork={artwork} /> : null}
      {pagerQ ? <PagerBar neighbors={neighbors} q={pagerQ} /> : null}
    </Layout>
  );
}
