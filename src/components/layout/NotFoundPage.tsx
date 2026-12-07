import { Link } from '@tanstack/react-router';

import { Layout } from './Layout';
import { useDocumentTitle } from './useDocumentTitle';
import { usePageHeading } from './usePageHeading';

const LINK_CLASSES =
  'font-semibold underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent';

type NotFoundPageProps = {
  title?: string;
  message?: string;
  /** The search the visitor came from: adds a link back to its results. */
  q?: string;
};

/** An empty gilt frame on the wall: decoration, hidden from screen readers. */
function EmptyFrame() {
  return (
    <div aria-hidden className="empty-frame">
      <span className="empty-frame-wire" />
      <span className="empty-frame-nail" />
      <div className="empty-frame-moulding">
        <div className="empty-frame-canvas" />
      </div>
    </div>
  );
}

export function NotFoundPage({
  title = 'Page not found',
  message = 'This page does not exist.',
  q,
}: NotFoundPageProps) {
  const headingRef = usePageHeading();
  useDocumentTitle(title);

  return (
    <Layout>
      <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center px-4 py-12 gallery-wall sm:py-16">
        <div className="flex flex-col items-center gap-8 sm:flex-row sm:items-end sm:gap-[clamp(2rem,6vw,4.5rem)]">
          <EmptyFrame />
          {/* The wall label next to the frame, as for any artwork */}
          <section className="flex w-full max-w-88 flex-col bg-bg px-5 pt-4.5 pb-5 text-fg shadow-md sm:mb-4 sm:w-60">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-xl/tight font-semibold outline-none"
            >
              {title}
            </h1>
            <p className="mt-0.5">Artist unknown</p>
            <p className="mt-2.5 font-mono text-xs text-fg-muted">
              Date unknown
              <br />
              Empty frame, 0 × 0 cm
              <br />
              SK-A-404
            </p>
            <p className="mt-3.5 border-t border-bg-subtle pt-3.5 text-sm">
              {message}
            </p>
            <div className="mt-3 flex flex-col items-start gap-2 text-sm">
              {q ? (
                <Link to="/" search={{ q }} className={LINK_CLASSES}>
                  Back to results: {q}
                </Link>
              ) : null}
              <Link to="/" className={LINK_CLASSES}>
                Search the collection
              </Link>
            </div>
          </section>
        </div>
      </div>
    </Layout>
  );
}

/** For the router: it passes route props that the page does not take. */
export const RouteNotFound = () => <NotFoundPage />;
