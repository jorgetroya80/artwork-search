import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  type RouterHistory,
} from '@tanstack/react-router';

import { normalizeSearchInput } from './api/rijksmuseum';
import { NotFoundPage } from './components/layout/NotFoundPage';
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
  notFoundComponent: NotFoundPage,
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

export const createAppRouter = (history?: RouterHistory) =>
  createRouter({ routeTree, history, scrollRestoration: true });

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
