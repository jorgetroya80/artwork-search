import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  type RouterHistory,
} from '@tanstack/react-router';

import { normalizeSearchInput } from './api/rijksmuseum';
import { RouteNotFound } from './components/layout/NotFoundPage';
import { setHeadingFocusPending } from './components/layout/usePageHeading';
import { ArtworkPage } from './features/artwork/ArtworkPage';
import { SearchPage } from './features/search/SearchPage';

type TermSearch = { q?: string };

// The router merges the result over the raw search, so a blank `q` must be set to `undefined`,
// not left out. The search parser turns `?q=1642` into a number, so numbers are read as text.
function validateTermSearch({ q }: Record<string, unknown>): TermSearch {
  const raw = typeof q === 'string' || typeof q === 'number' ? String(q) : '';
  return { q: normalizeSearchInput({ creator: raw })?.creator };
}

// Both pages read the same term, so it is validated once for every route.
const rootRoute = createRootRoute({
  validateSearch: validateTermSearch,
  component: Outlet,
  notFoundComponent: RouteNotFound,
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: SearchPage,
});

const artworkRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/artworks/$id',
  component: ArtworkPage,
});

const routeTree = rootRoute.addChildren([searchRoute, artworkRoute]);

export function createAppRouter(history?: RouterHistory) {
  const router = createRouter({ routeTree, history, scrollRestoration: true });
  setHeadingFocusPending(false);
  // A new page, not a new search on the same page: focus moves to its heading.
  router.subscribe(
    'onBeforeNavigate',
    ({ fromLocation, toLocation, pathChanged }) =>
      setHeadingFocusPending(
        Boolean(fromLocation) && pathChanged && !toLocation.state.keepFocus
      )
  );
  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
  interface HistoryState {
    /** Set by result cards: the history entry before this one is the results list. */
    fromResults?: boolean;
    /** Set by Previous / Next: focus stays on the control, not the new page's heading. */
    keepFocus?: boolean;
  }
}
