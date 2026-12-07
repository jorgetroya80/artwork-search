import { describe, expect, it } from 'vitest';

import { fromShortId, toShortId } from './ids';

const NIGHT_WATCH_ID = 'https://id.rijksmuseum.nl/200107928';

describe('toShortId', () => {
  it('keeps the numeric part of a Rijksmuseum id', () => {
    expect(toShortId(NIGHT_WATCH_ID)).toBe('200107928');
  });
});

describe('fromShortId', () => {
  it('builds the full id back', () => {
    expect(fromShortId('200107928')).toBe(NIGHT_WATCH_ID);
  });

  it.each(['', 'abc', '12a', '-1', '1.5', '../200107928'])(
    'gives null for %o',
    (shortId) => {
      expect(fromShortId(shortId)).toBeNull();
    }
  );
});
