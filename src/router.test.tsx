import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithRouter } from './test/render';

describe('routes', () => {
  it('renders the search page at /', async () => {
    await renderWithRouter('/');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Search the collection.' })
    ).toBeDefined();
  });

  it('renders the artwork page at /artworks/$id', async () => {
    await renderWithRouter('/artworks/200107928');

    expect(
      await screen.findByRole('heading', { level: 1, name: /^The Night Watch/ })
    ).toBeDefined();
  });

  it('renders the not-found page for an unknown path, with a link to search', async () => {
    await renderWithRouter('/no-such-page');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Page not found' })
    ).toBeDefined();
    expect(
      screen
        .getByRole('link', { name: 'Search the collection' })
        .getAttribute('href')
    ).toBe('/');
  });
});
