import { useEffect, useRef } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  type LinkProps,
} from '@tanstack/react-router';

import { toShortId, type ArtworkNeighbors } from '../../api/rijksmuseum';
import { getErrorMessage } from '../../components/collection/getErrorMessage';
import { STAGE_LINK_CLASSES } from './ArtworkStage';
import { ArrowLeftIcon, ArrowRightIcon } from './icons';

type Direction = 'previous' | 'next';
type Look = 'arrow' | 'bar';

type Control =
  | { kind: 'link'; id: string }
  /** Next on the last shown card: shows the next batch first. */
  | { kind: 'load' }
  | { kind: 'disabled'; isBusy?: boolean };

type PagerProps = { neighbors: ArtworkNeighbors; q: string };

const ARROW_CLASSES = `inline-flex size-14 flex-none items-center justify-center border-2 border-bg ${STAGE_LINK_CLASSES}`;
const BAR_CLASSES =
  'inline-flex min-h-14 items-center justify-center gap-2 font-mono text-xs tracking-[0.06em] text-bg uppercase';
const DISABLED_CLASSES = 'cursor-not-allowed opacity-40';

const LABELS = {
  previous: { arrow: 'Previous artwork', bar: 'Previous' },
  next: { arrow: 'Next artwork', bar: 'Next' },
} as const;

function getControl(
  neighbors: ArtworkNeighbors,
  direction: Direction
): Control {
  if (neighbors.status !== 'ready') return { kind: 'disabled' };
  if (direction === 'previous') {
    const { previousId } = neighbors;
    return previousId ? { kind: 'link', id: previousId } : { kind: 'disabled' };
  }
  const { next, isLoadingNext, loadNextError } = neighbors;
  if (next.kind === 'link') return next;
  if (next.kind === 'end' || loadNextError) return { kind: 'disabled' };
  return isLoadingNext ? { kind: 'disabled', isBusy: true } : { kind: 'load' };
}

// Stepping replaces the history entry (Back leaves the detail page in one step), keeps the way
// back to the results, and keeps focus on the control instead of moving it to the heading.
function useStepTarget(q: string) {
  const fromResults = useLocation({
    select: (location) => location.state.fromResults,
  });
  return (id: string) =>
    ({
      to: '/artworks/$id',
      params: { id: toShortId(id) },
      search: { q },
      replace: true,
      state: { fromResults, keepFocus: true },
    }) satisfies LinkProps;
}

type PagerControlProps = PagerProps & { direction: Direction; look: Look };

const controlKey = (control: Control) =>
  control.kind === 'link' ? control.id : control.kind;

// Next turns from a link into the show-more button (and back) at the edge of a batch, so the
// focused element is replaced. After a step from this control, focus moves to its replacement.
function useKeptFocus(control: Control) {
  const elementRef = useRef<HTMLElement | null>(null);
  const hasSteppedRef = useRef(false);
  const key = controlKey(control);

  useEffect(() => {
    if (!hasSteppedRef.current) return;
    hasSteppedRef.current = false;
    if (document.activeElement === document.body) elementRef.current?.focus();
  }, [key]);

  return {
    setElement: (element: HTMLElement | null) => {
      elementRef.current = element;
    },
    markStep: () => {
      hasSteppedRef.current = true;
    },
  };
}

function PagerControl({ neighbors, q, direction, look }: PagerControlProps) {
  const control = getControl(neighbors, direction);
  const { setElement, markStep } = useKeptFocus(control);
  const stepTarget = useStepTarget(q);
  const navigate = useNavigate();
  const label = LABELS[direction][look];
  const Icon = direction === 'previous' ? ArrowLeftIcon : ArrowRightIcon;
  const isArrow = look === 'arrow';
  const className = isArrow ? ARROW_CLASSES : BAR_CLASSES;
  const content = isArrow ? (
    <Icon size={22} />
  ) : direction === 'previous' ? (
    <>
      <Icon size={16} />
      {label}
    </>
  ) : (
    <>
      {label}
      <Icon size={16} />
    </>
  );

  async function showNextBatchAndStep() {
    if (neighbors.status !== 'ready') return;
    markStep();
    const nextId = await neighbors.loadNext();
    if (nextId) await navigate(stepTarget(nextId));
  }

  if (control.kind === 'link') {
    return (
      <Link
        {...stepTarget(control.id)}
        ref={setElement}
        onClick={markStep}
        aria-label={isArrow ? label : undefined}
        className={className}
      >
        {content}
      </Link>
    );
  }

  const isDisabled = control.kind === 'disabled';
  return (
    <button
      ref={setElement}
      type="button"
      aria-label={isArrow ? label : undefined}
      aria-disabled={isDisabled || undefined}
      aria-busy={(isDisabled && control.isBusy) || undefined}
      onClick={isDisabled ? undefined : () => void showNextBatchAndStep()}
      className={`${className} ${isDisabled ? DISABLED_CLASSES : ''}`}
    >
      {content}
    </button>
  );
}

/** One square arrow beside the image (from `sm`). */
export const PagerArrow = (props: PagerProps & { direction: Direction }) => (
  <PagerControl {...props} look="arrow" />
);

/** Previous / Next pinned to the bottom of the screen on phones. */
export function PagerBar(props: PagerProps) {
  return (
    <nav
      aria-label="Browse results"
      className="sticky bottom-0 z-10 grid grid-cols-2 bg-fg sm:hidden"
    >
      <div className="grid border-r border-fg-muted">
        <PagerControl {...props} direction="previous" look="bar" />
      </div>
      <div className="grid">
        <PagerControl {...props} direction="next" look="bar" />
      </div>
    </nav>
  );
}

/** The Load more error, when Next could not show the next batch. */
export function PagerError({ neighbors }: { neighbors: ArtworkNeighbors }) {
  if (neighbors.status !== 'ready' || !neighbors.loadNextError) return null;
  return (
    <p
      role="alert"
      className="bg-fg px-4 pb-4 text-center text-sm text-bg-subtle sm:px-6"
    >
      {getErrorMessage(neighbors.loadNextError)}
    </p>
  );
}
