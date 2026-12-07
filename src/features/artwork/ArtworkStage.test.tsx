import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import nightWatch from '../../test/fixtures/object-200107928.json';
import { server } from '../../test/msw/server';
import { renderWithRouter } from '../../test/render';

const NIGHT_WATCH_ID = 'https://id.rijksmuseum.nl/200107928';

const hrefOf = (element: HTMLElement) => element.getAttribute('href');

describe('ArtworkStage, opened from results', () => {
  it('links back to the results for q', async () => {
    await renderWithRouter('/artworks/200107928?q=Rembrandt');

    expect(
      hrefOf(screen.getByRole('link', { name: 'Back to results: Rembrandt' }))
    ).toBe('/?q=Rembrandt');
    // The phone bar has the same link as an icon.
    expect(hrefOf(screen.getByRole('link', { name: 'Back to results' }))).toBe(
      '/?q=Rembrandt'
    );
  });
});

describe('ArtworkStage, opened directly with q (reload or shared URL)', () => {
  it('opens the results as a new page, not by going back in history', async () => {
    const { router } = await renderWithRouter(
      '/artworks/200107928?q=Rembrandt'
    );

    fireEvent.click(
      screen.getByRole('link', { name: 'Back to results: Rembrandt' })
    );

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toEqual({ q: 'Rembrandt' });
    expect(router.history.length).toBe(2);
  });
});

describe('ArtworkStage, opened from a link', () => {
  it('links to the search page', async () => {
    await renderWithRouter('/artworks/200107928');

    const links = screen.getAllByRole('link', {
      name: 'Search the collection',
    });
    expect(links.map(hrefOf)).toEqual(['/', '/']);
    expect(screen.queryByRole('link', { name: /Back to results/ })).toBeNull();
  });
});

describe('ArtworkStage image', () => {
  it('shows the image at 1600 px, with the title as alt text', async () => {
    await renderWithRouter('/artworks/200107928');

    const image = await screen.findByRole('img', { name: /^The Night Watch/ });
    expect(image.getAttribute('src')).toBe(
      'https://iiif.micr.io/PJEZO/full/1600,/0/default.jpg'
    );
  });

  it('says so when the artwork has no image', async () => {
    server.use(
      http.get(NIGHT_WATCH_ID, () =>
        HttpResponse.json({ ...nightWatch, shows: [] })
      )
    );

    await renderWithRouter('/artworks/200107928');

    expect(await screen.findByText('No image available')).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('ArtworkStage phone bar', () => {
  it('has the wordmark as a link to the search page', async () => {
    await renderWithRouter('/artworks/200107928');

    expect(hrefOf(screen.getByRole('link', { name: 'Artwork Search' }))).toBe(
      '/'
    );
  });
});
