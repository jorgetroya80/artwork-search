import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import nightWatch from '../../test/fixtures/object-200107928.json';
import { server } from '../../test/msw/server';
import { renderWithRouter } from '../../test/render';

const NIGHT_WATCH_ID = 'https://id.rijksmuseum.nl/200107928';
const NIGHT_WATCH_TITLE =
  'The Night Watch Militia Company of District II under the Command of Captain Frans Banninck Cocq';

const requestedUrls: string[] = [];
const recordRequest = ({ request }: { request: Request }) => {
  requestedUrls.push(request.url);
};

beforeEach(() => {
  requestedUrls.length = 0;
  server.events.on('request:start', recordRequest);
});

afterEach(() => {
  server.events.removeListener('request:start', recordRequest);
});

const hrefOf = (element: HTMLElement) => element.getAttribute('href');
const findTitle = () =>
  screen.findByRole('heading', { level: 1, name: NIGHT_WATCH_TITLE });

describe('ArtworkPage', () => {
  it('shows the artwork for the id in the URL', async () => {
    await renderWithRouter('/artworks/200107928');

    expect(await findTitle()).toBeDefined();
    expect(screen.getByText('Painting / 1642')).toBeDefined();
    expect(
      screen.getByText(/^Rembrandt’s largest, most famous canvas/)
    ).toBeDefined();
  });

  it('sets the document title to the artwork title', async () => {
    await renderWithRouter('/artworks/200107928');
    await findTitle();

    expect(document.title).toBe(`${NIGHT_WATCH_TITLE} — Artwork Search`);
  });
});

describe('ArtworkPage loading', () => {
  it('shows the stage and a skeleton, with the back link already working', async () => {
    server.use(http.get(NIGHT_WATCH_ID, () => delay('infinite')));

    await renderWithRouter('/artworks/200107928?q=Rembrandt');

    expect(screen.getByRole('region', { name: 'Artwork' })).toBeDefined();
    expect(screen.getByLabelText('Loading artwork')).toBeDefined();
    expect(
      hrefOf(screen.getByRole('link', { name: 'Back to results: Rembrandt' }))
    ).toBe('/?q=Rembrandt');
  });
});

describe('ArtworkPage not found', () => {
  it('says so when the API does not know the id (HTTP 400)', async () => {
    await renderWithRouter('/artworks/999999999999');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Artwork not found',
      })
    ).toBeDefined();
    expect(
      hrefOf(screen.getByRole('link', { name: 'Search the collection' }))
    ).toBe('/');
    expect(screen.queryByRole('region', { name: 'Artwork' })).toBeNull();
    expect(document.title).toBe('Artwork not found — Artwork Search');
  });

  it('links back to the results when the visitor came from a search', async () => {
    await renderWithRouter('/artworks/999999999999?q=Rembrandt');

    await screen.findByRole('heading', { level: 1, name: 'Artwork not found' });
    expect(
      hrefOf(screen.getByRole('link', { name: 'Back to results: Rembrandt' }))
    ).toBe('/?q=Rembrandt');
  });

  it('sends no request for an id that is not a number', async () => {
    await renderWithRouter('/artworks/abc');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Artwork not found' })
    ).toBeDefined();
    await act(async () => {});
    expect(requestedUrls).toEqual([]);
    expect(document.title).toBe('Artwork not found — Artwork Search');
  });
});

describe('ArtworkPage not found, opened from a search', () => {
  it('sends no search for Previous / Next', async () => {
    await renderWithRouter('/artworks/abc?q=Rembrandt');
    await act(async () => {});

    expect(requestedUrls).toEqual([]);
  });
});

describe('ArtworkPage error', () => {
  it('shows the error with a retry that loads the artwork', async () => {
    server.use(
      http.get(NIGHT_WATCH_ID, () => new HttpResponse(null, { status: 500 }))
    );
    await renderWithRouter('/artworks/200107928');

    const alert = await screen.findByRole('alert');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'This artwork could not be loaded',
      })
    ).toBeDefined();

    server.use(http.get(NIGHT_WATCH_ID, () => HttpResponse.json(nightWatch)));
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await findTitle()).toBeDefined();
  });
});

describe('ArtworkPage focus', () => {
  it('leaves focus alone on the first load', async () => {
    await renderWithRouter('/artworks/200107928');
    await findTitle();

    expect(document.activeElement).toBe(document.body);
  });

  it('moves focus to the h1 after navigating to the page', async () => {
    const { router } = await renderWithRouter('/no-such-page');

    await act(() =>
      router.navigate({ to: '/artworks/$id', params: { id: '200107928' } })
    );

    const title = await findTitle();
    await waitFor(() => expect(document.activeElement).toBe(title));
  });
});
