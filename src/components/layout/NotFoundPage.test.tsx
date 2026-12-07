import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderInRouter } from '../../test/render';
import { NotFoundPage } from './NotFoundPage';

describe('NotFoundPage', () => {
  it('shows the title and message on a museum label', async () => {
    await renderInRouter(<NotFoundPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Page not found' })
    ).toBeDefined();
    expect(screen.getByText('Artist unknown')).toBeDefined();
    expect(screen.getByText(/SK-A-404/)).toBeDefined();
    expect(screen.getByText('This page does not exist.')).toBeDefined();
  });

  it('hangs an empty frame that screen readers skip', async () => {
    const { container } = await renderInRouter(<NotFoundPage />);

    const frame = container.querySelector('.empty-frame');
    expect(frame?.getAttribute('aria-hidden')).toBe('true');
  });

  it('links back to the results when a search term is given', async () => {
    await renderInRouter(
      <NotFoundPage title="Artwork not found" message="Gone." q="Rembrandt" />
    );

    expect(
      screen
        .getByRole('link', { name: 'Back to results: Rembrandt' })
        .getAttribute('href')
    ).toBe('/?q=Rembrandt');
    expect(
      screen
        .getByRole('link', { name: 'Search the collection' })
        .getAttribute('href')
    ).toBe('/');
  });
});
