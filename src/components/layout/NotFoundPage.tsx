import { Link } from '@tanstack/react-router';

import { Layout } from './Layout';
import { useDocumentTitle } from './useDocumentTitle';
import { usePageHeading } from './usePageHeading';

const LINK_CLASSES = 'font-mono text-sm uppercase underline';

type NotFoundPageProps = {
  title?: string;
  message?: string;
  /** The search the visitor came from: adds a link back to its results. */
  q?: string;
};

export function NotFoundPage({
  title = 'Page not found',
  message = 'This page does not exist.',
  q,
}: NotFoundPageProps) {
  const headingRef = usePageHeading();
  useDocumentTitle(title);

  return (
    <Layout>
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-16">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-4xl font-extrabold tracking-tight outline-none"
        >
          {title}
        </h1>
        <p className="text-fg-muted">{message}</p>
        {q ? (
          <Link to="/" search={{ q }} className={LINK_CLASSES}>
            Back to results: {q}
          </Link>
        ) : null}
        <Link to="/" className={LINK_CLASSES}>
          Search the collection
        </Link>
      </div>
    </Layout>
  );
}

/** For the router: it passes route props that the page does not take. */
export const RouteNotFound = () => <NotFoundPage />;
