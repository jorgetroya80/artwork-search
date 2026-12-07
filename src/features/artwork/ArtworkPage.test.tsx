import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithRouter } from '../../test/render';

const NIGHT_WATCH_TITLE =
  'The Night Watch Militia Company of District II under the Command of Captain Frans Banninck Cocq';

describe('ArtworkPage', () => {
  it('shows the artwork for the id in the URL', async () => {
    await renderWithRouter('/artworks/200107928');

    expect(
      await screen.findByRole('heading', { level: 1, name: NIGHT_WATCH_TITLE })
    ).toBeDefined();
    expect(screen.getByText('Painting / 1642')).toBeDefined();
    expect(
      screen.getByText(/^Rembrandt’s largest, most famous canvas/)
    ).toBeDefined();
  });
});
