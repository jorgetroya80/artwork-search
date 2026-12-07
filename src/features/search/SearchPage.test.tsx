import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PAGE_SIZE } from '../../api/rijksmuseum';
import { SEARCH_URL } from '../../api/rijksmuseum/constants';
import { rijksQueryKeys } from '../../api/rijksmuseum/queries';
import {
  generatedObjectId,
  makeGeneratedObject,
  makeSearchPage,
} from '../../test/msw/factories';
import { generatedSearchHandlers } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { createTestQueryClient, renderWithRouter } from '../../test/render';

const searchUrls: URL[] = [];
const recordSearch = ({ request }: { request: Request }) => {
  if (request.url.startsWith(SEARCH_URL)) searchUrls.push(new URL(request.url));
};

beforeEach(() => {
  searchUrls.length = 0;
  server.events.on('request:start', recordSearch);
});

afterEach(() => {
  server.events.removeListener('request:start', recordSearch);
});

const getInput = () => screen.getByRole('searchbox', { name: /Artist name$/ });
const getSearchButton = () =>
  screen.getByRole('button', { name: /^(Search|Searching…)$/ });
const typeTerm = (term: string) =>
  fireEvent.change(getInput(), { target: { value: term } });
const pressEnter = () => fireEvent.submit(screen.getByRole('search'));
const flushRequests = () => act(async () => {});
// Scoped to the list: the results header also has an <h2> for the submitted term.
const getCardHeadings = () =>
  within(screen.getByRole('list')).getAllByRole('heading', { level: 2 });

function renderPage(total = 23, path = '/') {
  server.use(...generatedSearchHandlers(total));
  return renderWithRouter(path);
}

describe('SearchPage form', () => {
  it('has one main landmark, one h1 and a search form', async () => {
    await renderPage();

    expect(screen.getByRole('main')).toBeDefined();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('search')).toBeDefined();
  });

  it('describes the input with the full-name hint', async () => {
    await renderPage();

    expect(
      screen.getByRole('searchbox', {
        name: '01 — Artist name',
        description: 'Use the full name, e.g. "Rembrandt"',
      })
    ).toBeDefined();
  });

  it.each(['', '   '])('keeps Search disabled for %j', async (term) => {
    await renderPage();

    typeTerm(term);
    pressEnter();
    await flushRequests();

    expect((getSearchButton() as HTMLButtonElement).disabled).toBe(true);
    expect(searchUrls).toHaveLength(0);
  });

  it('searches by creator only when Search is clicked', async () => {
    await renderPage();

    typeTerm('  Rembrandt  ');
    fireEvent.click(getSearchButton());
    await screen.findByText('Showing 10 of 23 results');

    expect(searchUrls).toHaveLength(1);
    expect(searchUrls[0].searchParams.get('creator')).toBe('Rembrandt');
    expect(searchUrls[0].searchParams.has('title')).toBe(false);
  });

  it('searches when Enter submits the form', async () => {
    await renderPage();

    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    expect(searchUrls).toHaveLength(1);
  });

  it('keeps focus in the input when Enter submits', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    getInput().focus();

    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    expect(document.activeElement).toBe(getInput());
  });

  it('shows Searching… and keeps focus while the search runs', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    getSearchButton().focus();

    fireEvent.click(getSearchButton());

    expect(getSearchButton().textContent).toBe('Searching…');
    expect(getSearchButton().getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(getSearchButton());

    await screen.findByText('Showing 10 of 23 results');
    expect(getSearchButton().textContent).toBe('Search');
    expect(getSearchButton().getAttribute('aria-disabled')).toBeNull();
  });

  it('ignores a second submit while the search runs', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    pressEnter();

    typeTerm('Vermeer');
    fireEvent.click(getSearchButton());
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    expect(searchUrls).toHaveLength(1);
    expect(searchUrls[0].searchParams.get('creator')).toBe('Rembrandt');
  });

  it('sends no request when the same term is submitted after success', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    typeTerm('Rembrandt ');
    pressEnter();
    await flushRequests();

    expect(searchUrls).toHaveLength(1);
  });
});

describe('SearchPage states', () => {
  const getHeading = () => screen.getByRole('heading', { level: 1 });

  it('shows the idle hero with a visible heading, the form and the featured artwork', async () => {
    await renderPage();

    expect(getHeading().className).not.toContain('sr-only');
    expect(screen.queryByRole('region', { name: 'Search results' })).toBeNull();
    expect(
      screen.getByRole('searchbox', { name: '01 — Artist name' })
    ).toBeDefined();
    expect(await screen.findByText(/The Night Watch/)).toBeDefined();
  });

  it('hides the heading, the featured artwork, and switches to the compact form after a search', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    expect(getHeading().className).toContain('sr-only');
    expect(
      screen.getByRole('searchbox', { name: 'Artist name' })
    ).toBeDefined();
    expect(
      screen.getByRole('region', { name: 'Search results' })
    ).toBeDefined();
    expect(screen.queryByText(/The Night Watch/)).toBeNull();
  });

  it('shows the submitted term in the results header', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    expect(
      screen.getByRole('heading', { level: 2, name: 'Rembrandt' })
    ).toBeDefined();
  });
});

describe('SearchPage URL', () => {
  it('runs the search from q when opened at /?q=', async () => {
    await renderPage(23, '/?q=Rembrandt');

    expect(await screen.findByText('Showing 10 of 23 results')).toBeDefined();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Rembrandt' })
    ).toBeDefined();
    expect(searchUrls[0].searchParams.get('creator')).toBe('Rembrandt');
  });

  it('reads a number q as text (the router parses ?q=1642 as a number)', async () => {
    await renderPage(23, '/?q=1642');

    expect(await screen.findByText('Showing 10 of 23 results')).toBeDefined();
    expect(
      screen.getByRole('heading', { level: 2, name: '1642' })
    ).toBeDefined();
    expect(searchUrls[0].searchParams.get('creator')).toBe('1642');
  });

  it('starts the input with the term from q', async () => {
    await renderPage(23, '/?q=Rembrandt');

    expect((getInput() as HTMLInputElement).value).toBe('Rembrandt');
  });

  it('normalizes q, so a blank q shows the idle page', async () => {
    await renderPage(23, '/?q=%20%20');
    await flushRequests();

    expect(screen.getByRole('heading', { level: 1 }).className).not.toContain(
      'sr-only'
    );
    expect(searchUrls).toHaveLength(0);
  });

  it('puts the submitted term in the URL as a new history entry', async () => {
    const { router } = await renderPage();
    typeTerm('  Rembrandt   van Rijn ');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    expect(router.state.location.search).toEqual({ q: 'Rembrandt van Rijn' });
    expect(router.history.length).toBe(2);
  });

  it('returns to the idle page with an empty input on history back', async () => {
    const { router } = await renderPage();
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');

    act(() => router.history.back());

    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: 'Search results' })
      ).toBeNull()
    );
    expect((getInput() as HTMLInputElement).value).toBe('');
  });

  it('adds no history entry when the same term is submitted again', async () => {
    const { router } = await renderPage(23, '/?q=Rembrandt');
    await screen.findByText('Showing 10 of 23 results');

    pressEnter();
    await flushRequests();

    expect(router.history.length).toBe(1);
  });

  it('sets the document title from the term', async () => {
    await renderPage();
    expect(document.title).toBe('Artwork Search');

    typeTerm('Rembrandt');
    pressEnter();

    await waitFor(() =>
      expect(document.title).toBe('Rembrandt — Artwork Search')
    );
  });
});

describe('SearchPage cards', () => {
  it('opens the detail page of a card, keeping the search term', async () => {
    const { router } = await renderPage(23, '/?q=Rembrandt');
    await waitFor(() => expect(getCardHeadings()).toHaveLength(10));

    fireEvent.click(screen.getAllByRole('link', { name: /Artwork https:/ })[0]);

    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/artworks\/\d+$/)
    );
    expect(router.state.location.search).toEqual({ q: 'Rembrandt' });
  });
});

describe('SearchPage back from a card', () => {
  it('goes back in history, so the list keeps its scroll position', async () => {
    const { router } = await renderPage(23, '/?q=Rembrandt');
    await waitFor(() => expect(getCardHeadings()).toHaveLength(10));
    fireEvent.click(screen.getAllByRole('link', { name: /Artwork https:/ })[0]);
    const backLink = await screen.findByRole('link', {
      name: 'Back to results: Rembrandt',
    });

    fireEvent.click(backLink);

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toEqual({ q: 'Rembrandt' });
    expect(router.history.length).toBe(2);
  });
});

describe('SearchPage new search', () => {
  it('replaces the results and starts again from 10 for a new term', async () => {
    await renderPage(23);
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByText('Showing 10 of 23 results');
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await screen.findByText('Showing 20 of 23 results');

    typeTerm('Vermeer');
    pressEnter();

    expect(
      await screen.findAllByRole('article', {
        name: 'Loading artwork',
        busy: true,
      })
    ).toHaveLength(PAGE_SIZE);
    expect(screen.getByRole('status').textContent).toBe('');
    expect(await screen.findByText('Showing 10 of 23 results')).toBeDefined();
    expect(searchUrls.at(-1)?.searchParams.get('creator')).toBe('Vermeer');
  });
});

describe('SearchPage status line', () => {
  it('uses the singular for one result', async () => {
    await renderPage(1);

    typeTerm('Rembrandt');
    pressEnter();

    expect(await screen.findByText('Showing 1 of 1 result')).toBeDefined();
  });

  it('formats large totals in en-US', async () => {
    await renderPage(1423);

    typeTerm('Rembrandt');
    pressEnter();

    expect(
      await screen.findByText('Showing 10 of 1,423 results')
    ).toBeDefined();
  });

  it('has no live region before any search', async () => {
    await renderPage();

    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('SearchPage results grid', () => {
  it('shows skeletons, then the first 10 artworks', async () => {
    await renderPage();
    typeTerm('Rembrandt');
    pressEnter();

    expect(
      await screen.findAllByRole('article', {
        name: 'Loading artwork',
        busy: true,
      })
    ).toHaveLength(PAGE_SIZE);
    expect(screen.getByRole('list', { busy: true })).toBeDefined();

    await screen.findByText('Showing 10 of 23 results');
    expect(screen.queryByRole('list', { busy: true })).toBeNull();
    await waitFor(() => expect(getCardHeadings()).toHaveLength(10));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getAllByText('Test Artist')).toHaveLength(10);
  });

  it('fails only the artwork that could not be loaded, and retries it', async () => {
    const failedId = generatedObjectId(2);
    let failures = 0;
    await renderPage();
    // Registered after the generated handlers, so it takes precedence.
    server.use(
      http.get(failedId, () => {
        failures += 1;
        if (failures <= 1) return new HttpResponse(null, { status: 400 });
        return HttpResponse.json(makeGeneratedObject(failedId));
      })
    );
    typeTerm('Rembrandt');
    pressEnter();

    await screen.findByText('This artwork could not be loaded.');
    await waitFor(() => expect(getCardHeadings()).toHaveLength(9));

    const failedItem = screen
      .getByText('This artwork could not be loaded.')
      .closest('li');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    // The Retry button leaves the card during the retry, so focus stays on the card's item.
    expect(document.activeElement).toBe(failedItem);
    await waitFor(() => expect(getCardHeadings()).toHaveLength(10));
    expect(document.activeElement).toBe(failedItem);
    expect(screen.queryByText('This artwork could not be loaded.')).toBeNull();
  });
});

describe('SearchPage empty and error states', () => {
  const GENERIC = 'Something went wrong. Please try again.';
  const failSearch = (status: number) =>
    server.use(http.get(SEARCH_URL, () => new HttpResponse(null, { status })));

  it('shows the empty message when nothing matches', async () => {
    await renderPage(0);
    typeTerm('Nobody');
    pressEnter();

    expect(
      await screen.findByText('No results found. Try another search term.')
    ).toBeDefined();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it.each([500, 400])(
    'shows the generic error for %i and recovers with Try again',
    async (status) => {
      await renderPage();
      failSearch(status);
      typeTerm('Rembrandt');
      pressEnter();

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain(GENERIC);

      server.resetHandlers(...generatedSearchHandlers(23));
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

      // The button leaves the page during the retry, so focus moves to a stable region.
      expect(document.activeElement).toBe(
        screen.getByRole('region', { name: 'Search results' })
      );
      expect(await screen.findByText('Showing 10 of 23 results')).toBeDefined();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );

  it('asks to try later when the service answers 429', async () => {
    await renderPage();
    failSearch(429);
    typeTerm('Rembrandt');
    pressEnter();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The service is not available right now. Please try again later.'
    );
  });

  it('starts a new search when a different term is submitted after an error', async () => {
    await renderPage();
    failSearch(400);
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByRole('alert');

    server.resetHandlers(...generatedSearchHandlers(23));
    typeTerm('Vermeer');
    pressEnter();

    expect(await screen.findByText('Showing 10 of 23 results')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(searchUrls.map((url) => url.searchParams.get('creator'))).toEqual([
      'Rembrandt',
      'Vermeer',
    ]);
  });

  it('retries when the same term is submitted after an error', async () => {
    await renderPage();
    failSearch(400);
    typeTerm('Rembrandt');
    pressEnter();
    await screen.findByRole('alert');

    const [, entityHandler] = generatedSearchHandlers(23);
    let releaseSearch = () => {};
    const searchGate = new Promise<void>((resolve) => {
      releaseSearch = resolve;
    });
    server.resetHandlers(
      http.get(SEARCH_URL, async () => {
        await searchGate;
        return HttpResponse.json(makeSearchPage({ total: 23, pageIndex: 0 }));
      }),
      entityHandler
    );
    pressEnter();

    expect(
      await screen.findByRole('button', { name: 'Searching…' })
    ).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();

    releaseSearch();
    expect(await screen.findByText('Showing 10 of 23 results')).toBeDefined();
  });
});

describe('SearchPage load more', () => {
  const headingCount = () => {
    const list = screen.queryByRole('list');
    return list
      ? within(list).queryAllByRole('heading', { level: 2 }).length
      : 0;
  };
  const getLoadMore = () =>
    screen.getByRole('button', { name: /^(Load more|Loading…)$/ });

  async function searchAndWait(total: number) {
    await renderPage(total);
    typeTerm('Rembrandt');
    pressEnter();
    await waitFor(() =>
      expect(headingCount()).toBe(Math.min(total, PAGE_SIZE))
    );
  }

  it('adds 10 artworks per click and hides the button after the last batch', async () => {
    await searchAndWait(23);
    const firstTitle = getCardHeadings()[0].textContent;

    fireEvent.click(getLoadMore());
    await waitFor(() => expect(headingCount()).toBe(20));
    expect(getCardHeadings()[0].textContent).toBe(firstTitle);
    expect(screen.getByText('Showing 20 of 23 results')).toBeDefined();

    fireEvent.click(getLoadMore());
    await waitFor(() => expect(headingCount()).toBe(23));
    expect(
      screen.queryByRole('button', { name: /^(Load more|Loading…)$/ })
    ).toBeNull();
  });

  it('has no Load more button when every result is shown', async () => {
    await searchAndWait(7);

    expect(
      screen.queryByRole('button', { name: /^(Load more|Loading…)$/ })
    ).toBeNull();
  });

  it('keeps the list on a failed next page and recovers on the next click', async () => {
    // Start with the first API page shown (100 cards) instead of clicking Load more 9 times.
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(
      rijksQueryKeys.visibleCount({ creator: 'Rembrandt' }),
      100
    );
    server.use(...generatedSearchHandlers(150));
    await renderWithRouter('/?q=Rembrandt', { queryClient });
    await waitFor(() => expect(headingCount()).toBe(100));

    let releaseSearch = () => {};
    const searchGate = new Promise<void>((resolve) => {
      releaseSearch = resolve;
    });
    server.use(
      http.get(SEARCH_URL, async () => {
        await searchGate;
        return new HttpResponse(null, { status: 500 });
      })
    );
    getLoadMore().focus();
    fireEvent.click(getLoadMore());

    expect(
      await screen.findByRole('button', { name: 'Loading…' })
    ).toBeDefined();
    expect(document.activeElement).toBe(getLoadMore());

    releaseSearch();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Something went wrong. Please try again.'
    );
    expect(headingCount()).toBe(100);
    expect(getLoadMore().textContent).toBe('Load more');

    server.resetHandlers(...generatedSearchHandlers(150));
    fireEvent.click(getLoadMore());

    await waitFor(() => expect(headingCount()).toBe(110));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
