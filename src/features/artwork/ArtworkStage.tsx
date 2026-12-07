import type { MouseEvent, ReactNode } from 'react';
import { Link, useLocation, useRouter } from '@tanstack/react-router';

import { toImageUrl, type Artwork } from '../../api/rijksmuseum';
import { ArrowLeftIcon, SearchIcon } from './icons';

export const DETAIL_IMAGE_WIDTH = 1600;

// The stage is dark (`fg` background), so focus and hover use the light tokens.
export const STAGE_LINK_CLASSES =
  'hover:text-bg-subtle focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-bg';
const TEXT_LINK_CLASSES = `inline-flex min-h-11 items-center gap-2.5 font-mono text-[13px] tracking-[0.06em] uppercase ${STAGE_LINK_CLASSES}`;
const ICON_LINK_CLASSES = `inline-flex size-12 items-center justify-center ${STAGE_LINK_CLASSES}`;

type ArtworkStageProps = {
  /** Undefined while the artwork loads or after an error; the links work already. */
  artwork: Artwork | undefined;
  isLoading: boolean;
  /** The search the visitor came from, if any. */
  q: string | undefined;
  /** Previous / Next arrows beside the image, from `sm`. */
  previousControl?: ReactNode;
  nextControl?: ReactNode;
};

/** Back to the results for `q`, or to the search page when the artwork was opened from a link. */
function StageLink({ q, variant }: { q?: string; variant: 'text' | 'icon' }) {
  const isText = variant === 'text';
  const label = q ? 'Back to results' : 'Search the collection';
  const text = q ? `${label}: ${q}` : label;
  const Icon = q ? ArrowLeftIcon : SearchIcon;
  const router = useRouter();
  const isFromResults = useLocation({
    select: (location) => location.state.fromResults === true,
  });

  // Opened from the results page: going back restores its scroll position. Otherwise (reload,
  // shared link) the link opens the results as a new page.
  function handleClick(event: MouseEvent) {
    if (!q || !isFromResults) return;
    event.preventDefault();
    router.history.back();
  }

  return (
    <Link
      to="/"
      search={{ q }}
      aria-label={isText ? undefined : label}
      onClick={handleClick}
      className={isText ? TEXT_LINK_CLASSES : ICON_LINK_CLASSES}
    >
      <Icon size={isText ? 18 : 22} />
      {isText ? text : null}
    </Link>
  );
}

function PhoneBar({ q }: { q?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-2 pt-2 sm:hidden">
      <StageLink q={q} variant="icon" />
      <Link
        to="/"
        className={`inline-flex min-h-11 items-center gap-2 text-sm font-extrabold tracking-wide uppercase font-stretch-125% ${STAGE_LINK_CLASSES}`}
      >
        <span aria-hidden className="size-2.5 bg-mark" />
        Artwork Search
      </Link>
      {/* Keeps the wordmark centered; the full-screen control will go here. */}
      <span aria-hidden className="size-12" />
    </div>
  );
}

type StageImageProps = Pick<ArtworkStageProps, 'artwork' | 'isLoading'>;

function StageImage({ artwork, isLoading }: StageImageProps) {
  const imageUrl = artwork?.imageUrl;

  return (
    <div
      className={`mt-2 flex h-105 min-w-0 flex-1 items-center justify-center sm:mt-0 sm:h-160 ${
        isLoading ? 'bg-fg-muted motion-safe:animate-pulse' : ''
      }`}
    >
      {imageUrl ? (
        <img
          src={toImageUrl(imageUrl, DETAIL_IMAGE_WIDTH)}
          alt={artwork.title}
          className="size-full object-contain"
        />
      ) : artwork ? (
        <p className="font-mono text-[13px] text-bg-subtle">
          No image available
        </p>
      ) : null}
    </div>
  );
}

export function ArtworkStage({
  artwork,
  q,
  isLoading,
  previousControl,
  nextControl,
}: ArtworkStageProps) {
  return (
    <section aria-label="Artwork" className="bg-fg text-bg">
      <PhoneBar q={q} />
      <div className="mx-auto flex w-full max-w-[1360px] flex-col sm:gap-5 sm:px-6 sm:pt-5 sm:pb-10">
        <div className="max-sm:hidden">
          <StageLink q={q} variant="text" />
        </div>
        <div className="flex items-center gap-6">
          {previousControl ? (
            <div className="max-sm:hidden">{previousControl}</div>
          ) : null}
          <StageImage artwork={artwork} isLoading={isLoading} />
          {nextControl ? (
            <div className="max-sm:hidden">{nextControl}</div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
