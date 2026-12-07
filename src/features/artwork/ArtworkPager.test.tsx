import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { SEARCH_URL } from '../../api/rijksmuseum/constants';
import { rijksQueryKeys } from '../../api/rijksmuseum/queries';
import { generatedObjectId } from '../../test/msw/factories';
import { generatedSearchHandlers } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { createTestQueryClient, renderWithRouter } from '../../test/render';

const shortId = (index: number) => generatedObjectId(index).split('/').at(-1);
const detailPath = (index: number, q = 'Rembrandt') =>
  `/artworks/${shortId(index)}${q ? `?q=${q}` : ''}`;

function renderDetail(
  total: number,
  index: number,
  { q = 'Rembrandt', visibleCount }: { q?: string; visibleCount?: number } = {}
) {
  server.use(...generatedSearchHandlers(total));
  const queryClient = createTestQueryClient();
  if (visibleCount) {
    queryClient.setQueryData(
      rijksQueryKeys.visibleCount({ creator: 'Rembrandt' }),
      visibleCount
    );
  }
  return renderWithRouter(detailPath(index, q), { queryClient });
}

const findNext = () => screen.findByRole('link', { name: 'Next artwork' });
// Next is a disabled button while the search loads; on the last shown card it then becomes an
// enabled button that shows the next batch.
async function findLoadingNext() {
  const next = await screen.findByRole('button', { name: 'Next artwork' });
  await waitFor(() => expect(next.getAttribute('aria-disabled')).toBeNull());
  return next;
}
const getPhoneBar = () =>
  screen.getByRole('navigation', { name: 'Browse results' });

describe('ArtworkPager', () => {
  it('disables Previous on the first card and links Next to the second', async () => {
    await renderDetail(23, 0);

    expect((await findNext()).getAttribute('href')).toBe(detailPath(1));
    expect(
      screen
        .getByRole('button', { name: 'Previous artwork' })
        .getAttribute('aria-disabled')
    ).toBe('true');
  });

  it('has a phone bar with the same controls', async () => {
    await renderDetail(23, 5);
    await findNext();

    const bar = getPhoneBar();
    expect(
      within(bar)
        .getByRole('link', { name: /Previous/ })
        .getAttribute('href')
    ).toBe(detailPath(4));
    expect(
      within(bar).getByRole('link', { name: /Next/ }).getAttribute('href')
    ).toBe(detailPath(6));
  });

  it('replaces the history entry and keeps focus on Next', async () => {
    const { router } = await renderDetail(23, 0);
    const next = await findNext();
    next.focus();

    fireEvent.click(next);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/artworks/${shortId(1)}`)
    );
    expect(router.state.location.search).toEqual({ q: 'Rembrandt' });
    expect(router.history.length).toBe(1);
    expect(document.activeElement).toBe(next);
  });

  it('keeps focus on Next when it turns into the show-more button', async () => {
    const { router } = await renderDetail(23, 8);
    const next = await findNext();
    next.focus();

    fireEvent.click(next);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/artworks/${shortId(9)}`)
    );
    const loadingNext = await findLoadingNext();
    await waitFor(() => expect(document.activeElement).toBe(loadingNext));
  });

  it('shows the next batch from the last shown card, then opens its first card', async () => {
    const { router, queryClient } = await renderDetail(23, 9);
    const next = await findLoadingNext();

    fireEvent.click(next);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/artworks/${shortId(10)}`)
    );
    expect(
      queryClient.getQueryData(
        rijksQueryKeys.visibleCount({ creator: 'Rembrandt' })
      )
    ).toBe(20);
  });

  it('disables Next on the last result', async () => {
    await renderDetail(25, 24, { visibleCount: 30 });

    await waitFor(() =>
      expect(
        screen
          .getByRole('button', { name: 'Next artwork' })
          .getAttribute('aria-disabled')
      ).toBe('true')
    );
  });

  it('disables Next and shows the error when the next page fails', async () => {
    await renderDetail(150, 99, { visibleCount: 100 });
    const next = await findLoadingNext();
    server.use(
      http.get(SEARCH_URL, () => new HttpResponse(null, { status: 503 }))
    );

    fireEvent.click(next);

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(next.getAttribute('aria-disabled')).toBe('true');
  });

  it('is not shown without a search term', async () => {
    await renderDetail(23, 0, { q: '' });
    await screen.findByRole('heading', { level: 1 });

    expect(screen.queryByRole('link', { name: 'Next artwork' })).toBeNull();
    expect(
      screen.queryByRole('navigation', { name: 'Browse results' })
    ).toBeNull();
  });

  it('is not shown for a card outside the shown batch (after a reload)', async () => {
    await renderDetail(150, 25);
    await screen.findByRole('heading', { level: 1 });

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Previous artwork' })
      ).toBeNull()
    );
    expect(screen.queryByRole('link', { name: 'Next artwork' })).toBeNull();
  });
});
