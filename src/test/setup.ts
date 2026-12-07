import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from './msw/server';

// jsdom has no layout, so it does not implement scrolling; the router scrolls on navigation.
// Some test files run in Node, without a window.
if (typeof window !== 'undefined') window.scrollTo = () => {};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
// Vitest globals are off, so Testing Library cannot register its own cleanup.
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
