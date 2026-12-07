import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { ENTITY_URL_PREFIX, SEARCH_URL } from '../../api/rijksmuseum/constants';
import nightWatch from '../../test/fixtures/object-200107928.json';
import { generatedObjectId } from '../../test/msw/factories';
import { generatedSearchHandlers } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderWithRouter } from '../../test/render';

const NIGHT_WATCH_ID = 'https://id.rijksmuseum.nl/200107928';
const ARTIST_Q = 'Rembrandt+van+Rijn';

const shortId = (id: string) => id.split('/').at(-1);
const GENERATED_WORK_IDS = new Set([0, 1, 2, 3, 4].map(generatedObjectId));

// The first search result is the Night Watch itself, then five generated works.
const serveArtistSearch = () =>
  server.use(
    http.get(SEARCH_URL, () =>
      HttpResponse.json({
        partOf: { totalItems: 6 },
        orderedItems: [
          { id: NIGHT_WATCH_ID },
          ...[...GENERATED_WORK_IDS].map((id) => ({ id })),
        ],
      })
    ),
    ...generatedSearchHandlers(0).slice(1)
  );

const findSection = () =>
  screen.findByRole('region', { name: 'More by Rembrandt van Rijn' });

describe('MoreByArtist', () => {
  it('shows four other works by the artist, linked with the artist as search term', async () => {
    serveArtistSearch();
    await renderWithRouter('/artworks/200107928');

    const section = await findSection();
    await waitFor(() =>
      expect(
        within(section).getAllByRole('heading', { level: 3 })
      ).toHaveLength(4)
    );
    const hrefs = within(section)
      .getAllByRole('link', { name: /Artwork https:/ })
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(
      [0, 1, 2, 3].map(
        (index) =>
          `/artworks/${shortId(generatedObjectId(index))}?q=${ARTIST_Q}`
      )
    );
  });

  it('hides the third and fourth work on phones', async () => {
    serveArtistSearch();
    await renderWithRouter('/artworks/200107928');

    const items = within(await findSection()).getAllByRole('listitem');
    expect(
      items.map((item) => item.className.includes('max-sm:hidden'))
    ).toEqual([false, false, true, true]);
  });

  it('links to all works by the artist', async () => {
    serveArtistSearch();
    await renderWithRouter('/artworks/200107928');

    const links = within(await findSection()).getAllByRole('link', {
      name: 'See all works by Rembrandt van Rijn',
    });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/?q=${ARTIST_Q}`,
      `/?q=${ARTIST_Q}`,
    ]);
  });

  it('shows skeleton cards while the search loads', async () => {
    server.use(http.get(SEARCH_URL, () => delay('infinite')));
    await renderWithRouter('/artworks/200107928');

    const section = await findSection();
    expect(within(section).getByRole('list', { busy: true })).toBeDefined();
  });

  it('shows a skeleton for each work that is still loading', async () => {
    serveArtistSearch();
    server.use(
      http.get(`${ENTITY_URL_PREFIX}:id`, ({ request }) =>
        GENERATED_WORK_IDS.has(request.url) ? delay('infinite') : undefined
      )
    );
    const { queryClient } = await renderWithRouter('/artworks/200107928');

    const section = await findSection();
    // Past the search itself, which shows its own skeletons.
    await waitFor(() =>
      expect(
        queryClient.isFetching({ queryKey: ['rijksmuseum', 'search'] })
      ).toBe(0)
    );
    expect(within(section).getAllByRole('listitem')).toHaveLength(4);
    expect(within(section).queryAllByRole('heading', { level: 3 })).toEqual([]);
  });

  it('is not shown, with no alert, when every work fails to load', async () => {
    serveArtistSearch();
    server.use(
      http.get(`${ENTITY_URL_PREFIX}:id`, ({ request }) =>
        GENERATED_WORK_IDS.has(request.url)
          ? new HttpResponse(null, { status: 404 })
          : undefined
      )
    );
    await renderWithRouter('/artworks/200107928');
    await findSection();

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /^More by/ })).toBeNull()
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is not shown when the visitor came from a search', async () => {
    serveArtistSearch();
    await renderWithRouter('/artworks/200107928?q=Rembrandt');
    await screen.findByRole('heading', { level: 1, name: /^The Night Watch/ });

    expect(screen.queryByRole('region', { name: /^More by/ })).toBeNull();
  });

  it('is not shown, with no alert, when the search fails', async () => {
    server.use(
      http.get(SEARCH_URL, () => new HttpResponse(null, { status: 500 }))
    );
    await renderWithRouter('/artworks/200107928');
    await screen.findByRole('heading', { level: 1, name: /^The Night Watch/ });

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /^More by/ })).toBeNull()
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is not shown when the artwork has no artist', async () => {
    server.use(
      http.get(NIGHT_WATCH_ID, () =>
        HttpResponse.json({ ...nightWatch, produced_by: {} })
      )
    );
    await renderWithRouter('/artworks/200107928');
    await screen.findByRole('heading', { level: 1, name: /^The Night Watch/ });

    expect(screen.queryByRole('region', { name: /^More by/ })).toBeNull();
  });
});
