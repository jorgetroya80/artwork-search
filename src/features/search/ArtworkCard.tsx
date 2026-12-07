import { Link } from '@tanstack/react-router';

import {
  toShortId,
  type Artwork,
  type ArtworkResult,
} from '../../api/rijksmuseum';
import { ArtworkImage } from '../../components/collection/ArtworkImage';
import { formatDateRange } from '../../components/collection/formatDateRange';
import { Button } from '../../components/ui';

const CARD_CLASSES = 'flex h-full flex-col';
const BODY_CLASSES = 'flex flex-col gap-1 border-t border-fg p-3';

type ArtworkCardProps = {
  result: ArtworkResult;
  /** The search the card belongs to; the detail page links back to it. */
  searchTerm: string;
  /** Runs after Retry starts the item retry, while the Retry button leaves the page. */
  onRetryStart?: () => void;
};

export function ArtworkCard({
  result,
  searchTerm,
  onRetryStart,
}: ArtworkCardProps) {
  switch (result.status) {
    case 'pending':
      return <ArtworkCardSkeleton />;
    case 'error':
      return (
        <ArtworkCardError
          onRetry={() => {
            result.retry();
            onRetryStart?.();
          }}
        />
      );
    case 'success':
      return (
        <ArtworkCardContent artwork={result.artwork} searchTerm={searchTerm} />
      );
  }
}

export function ArtworkCardSkeleton() {
  return (
    <article aria-label="Loading artwork" aria-busy className={CARD_CLASSES}>
      <div className="aspect-4/3 w-full bg-bg-subtle motion-safe:animate-pulse" />
      <div className={`${BODY_CLASSES} gap-2`}>
        <div className="h-4 w-3/4 bg-bg-subtle motion-safe:animate-pulse" />
        <div className="h-4 w-1/2 bg-bg-subtle motion-safe:animate-pulse" />
      </div>
    </article>
  );
}

function ArtworkCardError({ onRetry }: { onRetry: () => void }) {
  return (
    <article
      className={`${CARD_CLASSES} items-center justify-center gap-3 p-4 text-center`}
    >
      <p className="text-fg-muted">This artwork could not be loaded.</p>
      <Button onClick={onRetry}>Retry</Button>
    </article>
  );
}

type ArtworkCardContentProps = { artwork: Artwork; searchTerm: string };

function ArtworkCardContent({ artwork, searchTerm }: ArtworkCardContentProps) {
  const date = formatDateRange(artwork.date);

  return (
    <article className={CARD_CLASSES}>
      <Link
        to="/artworks/$id"
        params={{ id: toShortId(artwork.id) }}
        search={{ q: searchTerm }}
        state={{ fromResults: true }}
        className={`${CARD_CLASSES} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent`}
      >
        <ArtworkImage src={artwork.thumbnailUrl} alt={artwork.title} />
        <div className={`${BODY_CLASSES} wrap-break-word`}>
          <h2 title={artwork.title} className="line-clamp-2 font-semibold">
            {artwork.title}
          </h2>
          {artwork.artists.length > 0 && (
            <p className="text-sm text-fg-muted">
              {artwork.artists.join(', ')}
            </p>
          )}
          {date && <p className="font-mono text-sm text-fg-muted">{date}</p>}
        </div>
      </Link>
    </article>
  );
}
