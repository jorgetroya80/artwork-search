import { useEffect } from 'react';

const SITE_TITLE = 'Artwork Search';

/** "{pageTitle} — Artwork Search", or the site name alone. */
export function useDocumentTitle(pageTitle?: string) {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} — ${SITE_TITLE}` : SITE_TITLE;
  }, [pageTitle]);
}
