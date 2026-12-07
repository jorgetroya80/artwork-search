import { ENTITY_URL_PREFIX } from './constants';

const SHORT_ID = /^\d+$/;

/** The numeric part of a Rijksmuseum id, for URLs: `…/200107928` → `200107928`. */
export const toShortId = (id: string) => id.slice(ENTITY_URL_PREFIX.length);

/** The full id for a short id, or `null` when it is not all digits. */
export const fromShortId = (shortId: string): string | null =>
  SHORT_ID.test(shortId) ? `${ENTITY_URL_PREFIX}${shortId}` : null;
