import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Artwork } from '../../api/rijksmuseum';
import { ArtworkFacts } from './ArtworkFacts';

const NIGHT_WATCH: Artwork = {
  id: 'https://id.rijksmuseum.nl/200107928',
  objectNumber: 'SK-C-5',
  title: 'The Night Watch',
  artists: ['Rembrandt van Rijn'],
  date: { start: '1642-01-01T00:00:00Z', end: '1642-12-31T23:59:59Z' },
  imageUrl: null,
  thumbnailUrl: null,
  type: 'painting',
  description: 'Rembrandt’s largest, most famous canvas.',
  material: 'oil on canvas',
  dimensions: '379.5 × 453.5 cm',
};

const renderFacts = (artwork: Partial<Artwork> = {}) =>
  render(<ArtworkFacts artwork={{ ...NIGHT_WATCH, ...artwork }} />);

const getFacts = () =>
  screen
    .getAllByRole('term')
    .map((term) => [term.textContent, term.nextElementSibling?.textContent]);

describe('ArtworkFacts', () => {
  it('shows the type and date above the title', () => {
    renderFacts();

    expect(screen.getByText('Painting / 1642')).toBeDefined();
  });

  it('shows only the part of the kicker that exists', () => {
    renderFacts({ type: null });

    expect(screen.getByText('1642', { selector: 'p' })).toBeDefined();
  });

  it('has no kicker without type and date', () => {
    const { container } = renderFacts({
      type: null,
      date: { start: null, end: null },
    });

    expect(container.querySelector('[data-kicker]')).toBeNull();
  });

  it('shows the title as the only h1, and the artists', () => {
    renderFacts({ artists: ['Rembrandt van Rijn', 'Studio of Rembrandt'] });

    expect(
      screen.getByRole('heading', { level: 1, name: 'The Night Watch' })
    ).toBeDefined();
    expect(
      screen.getByText('Rembrandt van Rijn, Studio of Rembrandt', {
        selector: 'p',
      })
    ).toBeDefined();
  });

  it('shows the description', () => {
    renderFacts();

    expect(
      screen.getByText('Rembrandt’s largest, most famous canvas.')
    ).toBeDefined();
  });

  it('has no description paragraph without a description', () => {
    renderFacts({ description: null });

    expect(screen.queryByText(/most famous canvas/)).toBeNull();
  });

  it('lists the facts in order', () => {
    renderFacts();

    expect(getFacts()).toEqual([
      ['Artist', 'Rembrandt van Rijn'],
      ['Date', '1642'],
      ['Material', 'Oil on canvas'],
      ['Dimensions', '379.5 × 453.5 cm'],
      ['Object no.', 'SK-C-5'],
      ['Collection', 'Rijksmuseum'],
    ]);
  });

  it('says Artists for more than one, and leaves out missing facts', () => {
    renderFacts({
      artists: ['A', 'B'],
      date: { start: null, end: null },
      material: null,
      dimensions: null,
      objectNumber: null,
    });

    expect(getFacts()).toEqual([
      ['Artists', 'A, B'],
      ['Collection', 'Rijksmuseum'],
    ]);
  });
});
