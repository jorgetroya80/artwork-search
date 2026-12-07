import type { Ref } from 'react';

import type { Artwork } from '../../api/rijksmuseum';
import { formatDateRange } from '../../components/collection/formatDateRange';

const COLLECTION = 'Rijksmuseum';

type Fact = {
  label: string;
  value: string | null;
  isRepeatedOnPhone?: boolean;
};

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

function getFacts(artwork: Artwork, date: string | null): Fact[] {
  const artists = artwork.artists.join(', ');
  return [
    {
      label: artwork.artists.length > 1 ? 'Artists' : 'Artist',
      value: artists || null,
      isRepeatedOnPhone: true,
    },
    { label: 'Date', value: date, isRepeatedOnPhone: true },
    {
      label: 'Material',
      value: artwork.material && capitalize(artwork.material),
    },
    { label: 'Dimensions', value: artwork.dimensions },
    { label: 'Object no.', value: artwork.objectNumber },
    { label: 'Collection', value: COLLECTION },
  ];
}

function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl className="order-2 grid grid-cols-2 border-t-2 border-fg sm:order-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
      {facts.map(({ label, value, isRepeatedOnPhone }) =>
        value ? (
          // Artist and date already sit under the title on phones.
          <div
            key={label}
            className={`flex min-w-0 flex-col gap-1 border-b border-fg py-3 pr-3 sm:gap-1.5 sm:py-4 sm:pr-4 ${
              isRepeatedOnPhone ? 'max-sm:hidden' : ''
            }`}
          >
            <dt className="font-mono text-[11px] tracking-[0.06em] text-fg-muted uppercase sm:text-xs">
              {label}
            </dt>
            <dd className="text-[15px] font-semibold wrap-break-word sm:text-lg">
              {value}
            </dd>
          </div>
        ) : null
      )}
    </dl>
  );
}

type ArtworkFactsProps = {
  artwork: Artwork;
  headingRef?: Ref<HTMLHeadingElement>;
};

export function ArtworkFacts({ artwork, headingRef }: ArtworkFactsProps) {
  const date = formatDateRange(artwork.date);
  const kicker = [artwork.type && capitalize(artwork.type), date]
    .filter(Boolean)
    .join(' / ');

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-4 pt-7 pb-10 sm:gap-12 sm:px-6 sm:pt-14 sm:pb-24 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:content-start lg:gap-x-16 lg:gap-y-6">
      <div className="order-1 flex min-w-0 flex-col gap-2.5 sm:gap-6">
        {kicker ? (
          <p
            data-kicker
            className="flex items-center gap-2 font-mono text-xs tracking-[0.06em] uppercase sm:gap-2.5 sm:text-[13px]"
          >
            <span aria-hidden className="size-2 bg-mark sm:size-2.5" />
            {kicker}
          </p>
        ) : null}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[40px] leading-[0.95] font-extrabold tracking-[-0.03em] wrap-break-word hyphens-auto outline-none sm:text-[clamp(48px,6vw,96px)] sm:leading-[0.9] sm:tracking-[-0.035em] sm:font-stretch-112%"
        >
          {artwork.title}
        </h1>
        {artwork.artists.length > 0 ? (
          <p className="text-lg font-medium sm:text-2xl">
            {artwork.artists.join(', ')}
          </p>
        ) : null}
      </div>
      <FactList facts={getFacts(artwork, date)} />
      {artwork.description ? (
        <p className="order-3 max-w-[62ch] text-fg-muted sm:order-2 lg:col-start-1">
          {artwork.description}
        </p>
      ) : null}
    </div>
  );
}
