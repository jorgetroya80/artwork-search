import type { PropsWithChildren, ReactElement } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, renderHook } from '@testing-library/react';

import { createQueryClient } from '../api/rijksmuseum/queryClient';
import { createAppRouter } from '../router';

/** The production QueryClient, without waiting between retries. */
export function createTestQueryClient() {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  return queryClient;
}

function createWrapper(queryClient = createTestQueryClient()) {
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

/** Renders a hook with a fresh test QueryClient. */
export function renderHookWithClient<TResult, TProps>(
  hook: (props: TProps) => TResult,
  {
    queryClient: client,
    ...options
  }: { initialProps?: TProps; queryClient?: QueryClient } = {}
) {
  const { queryClient, wrapper } = createWrapper(client);
  return { queryClient, ...renderHook(hook, { ...options, wrapper }) };
}

/** Renders UI with a fresh test QueryClient. */
export function renderWithClient(ui: ReactElement) {
  const { queryClient, wrapper } = createWrapper();
  return { queryClient, ...render(ui, { wrapper }) };
}

/** Renders the app's routes at `path`, on a memory history and a fresh test QueryClient. */
export async function renderWithRouter(
  path: string,
  { queryClient: client }: { queryClient?: QueryClient } = {}
) {
  const { queryClient, wrapper } = createWrapper(client);
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] })
  );
  await router.load();
  return {
    queryClient,
    router,
    ...render(<RouterProvider router={router} />, { wrapper }),
  };
}

/** Renders UI inside a bare router at `/`, for components that contain router links. */
export async function renderInRouter(ui: ReactElement) {
  const { queryClient, wrapper } = createWrapper();
  const router = createRouter({
    routeTree: createRootRoute({ component: () => ui }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  return {
    queryClient,
    router,
    ...render(<RouterProvider router={router} />, { wrapper }),
  };
}
