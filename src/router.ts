import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  type RouterHistory,
} from '@tanstack/react-router';

import { NotFoundPage } from './components/layout/NotFoundPage';
import { ArtworkPage } from './features/artwork/ArtworkPage';
import { SearchPage } from './features/search/SearchPage';

const rootRoute = createRootRoute({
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
