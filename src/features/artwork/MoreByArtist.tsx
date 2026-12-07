import { Link } from '@tanstack/react-router';

import {
  toShortId,
  useSearchPreview,
  type Artwork,
  type ArtworkResult,
} from '../../api/rijksmuseum';
import { ArtworkImage } from '../../components/collection/ArtworkImage';
import { formatDateRange } from '../../components/collection/formatDateRange';
import { ArrowRightIcon } from './icons';

const PREVIEW_SIZE = 4;
const PHONE_PREVIEW_SIZE = 2;

const SKELETON_KEYS = Array.from(
  { length: PREVIEW_SIZE },
  (_, index) => `skeleton-${index}`
);

const GRID_CLASSES =
  'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-x-6 sm:gap-y-10';

// The phone layout shows the first two works only.
const itemClasses = (index: number) =>
  `min-w-0 ${index >= PHONE_PREVIEW_SIZE ? 'max-sm:hidden' : ''}`;

function WorkCard({ artwork, artist }: { artwork: Artwork; artist: string }) {
  const date = formatDateRange(artwork.date);

  return (
    <Link
      to="/artworks/$id"
      params={{ id: toShortId(artwork.id) }}
      search={{ q: artist }}
      className="flex flex-col gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:gap-3"
    >
      <ArtworkImage src={artwork.thumbnailUrl} alt={artwork.title} />
      <span className="flex flex-col gap-0.5 border-t border-fg pt-2 sm:gap-1 sm:pt-2.5">
        <h3 className="line-clamp-2 text-base/tight font-semibold sm:text-[19px] sm:tracking-[-0.01em]">
          {artwork.title}
        </h3>
        {date ? (
          <span className="font-mono text-xs text-fg-muted sm:text-[13px]">
            {date}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

function SeeAllLink({
  artist,
  look,
}: {
  artist: string;
  look: 'text' | 'button';
}) {
  const className =
    look === 'text'
      ? 'inline-flex min-h-11 items-center gap-2.5 font-mono text-[13px] tracking-[0.06em] uppercase max-sm:hidden'
      : 'inline-flex min-h-13 items-center justify-center gap-2.5 border-2 border-fg px-4 py-2 text-center text-[15px] font-bold tracking-wide uppercase font-stretch-112% sm:hidden';

  return (
    <Link to="/" search={{ q: artist }} className={className}>
      See all works by {artist}
      <ArrowRightIcon />
    </Link>
  );
}

const WorkSkeleton = () => (
  <div className="aspect-4/3 w-full bg-bg-subtle motion-safe:animate-pulse" />
);

type WorkListProps = { artworks: ArtworkResult[]; artist: string };

function WorkList({ artworks, artist }: WorkListProps) {
  // Failed works are left out, so the phone limit counts the works shown.
  const shown = artworks.filter((result) => result.status !== 'error');
  const isLoading = shown.some((result) => result.status === 'pending');

  return (
    <ul aria-busy={isLoading || undefined} className={GRID_CLASSES}>
      {shown.map((result, index) => (
        <li key={result.id} className={itemClasses(index)}>
          {result.status === 'success' ? (
            <WorkCard artwork={result.artwork} artist={artist} />
          ) : (
            <WorkSkeleton />
          )}
        </li>
      ))}
    </ul>
  );
}

function SkeletonList() {
  return (
    <ul aria-busy className={GRID_CLASSES}>
      {SKELETON_KEYS.map((key, index) => (
        <li key={key} className={itemClasses(index)}>
          <WorkSkeleton />
        </li>
      ))}
    </ul>
  );
}

/** Other works by the artwork's first artist. Secondary content: on error it is left out. */
export function MoreByArtist({ artwork }: { artwork: Artwork }) {
  const [artist] = artwork.artists;
  const preview = useSearchPreview(
    { creator: artist },
    { limit: PREVIEW_SIZE, excludeId: artwork.id }
  );
  const hasWorks = preview.artworks.some(({ status }) => status !== 'error');
  const isEmpty = preview.status === 'success' && !hasWorks;

  if (!artist || preview.status === 'error' || isEmpty) return null;

  const heading = `More by ${artist}`;
  return (
    <section
      aria-label={heading}
      className="mx-auto flex w-full max-w-[1360px] flex-col gap-5 px-4 pb-10 sm:gap-7 sm:px-6 sm:pb-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-fg pb-3 sm:pb-3.5">
        <h2 className="text-2xl leading-[1.1] font-extrabold tracking-[-0.02em] sm:text-[32px] sm:leading-none sm:tracking-tight">
          {heading}
        </h2>
        <SeeAllLink artist={artist} look="text" />
      </div>
      {preview.status === 'pending' ? (
        <SkeletonList />
      ) : (
        <WorkList artworks={preview.artworks} artist={artist} />
      )}
      <SeeAllLink artist={artist} look="button" />
    </section>
  );
}
