import { describe, expect, it } from 'vitest';

import { isNotFoundError, RijksApiError } from './errors';

const URL = 'https://id.rijksmuseum.nl/1';
const httpError = (status: number) =>
  new RijksApiError('failed', { kind: 'http', url: URL, status });

describe('isNotFoundError', () => {
  it.each([400, 404])('is true for HTTP %i', (status) => {
    expect(isNotFoundError(httpError(status))).toBe(true);
  });

  it.each([
    ['HTTP 500', httpError(500)],
    [
      'a network error',
      new RijksApiError('failed', { kind: 'network', url: URL }),
    ],
    ['a plain Error', new Error('failed')],
    ['null', null],
  ])('is false for %s', (_, error) => {
    expect(isNotFoundError(error)).toBe(false);
  });
});
