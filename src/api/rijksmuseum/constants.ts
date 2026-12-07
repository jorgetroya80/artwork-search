export const SEARCH_URL = 'https://data.rijksmuseum.nl/search/collection';
export const ENTITY_URL_PREFIX = 'https://id.rijksmuseum.nl/';

export const PAGE_SIZE = 10;
export const API_PAGE_SIZE = 100;
export const THUMBNAIL_WIDTH = 400;
export const REQUEST_TIMEOUT_MS = 15_000;

export const AAT = {
  english: 'http://vocab.getty.edu/aat/300388277',
  preferredTerm: 'http://vocab.getty.edu/aat/300404670',
  typeOfWork: 'http://vocab.getty.edu/aat/300435443',
  materialsStatement: 'http://vocab.getty.edu/aat/300435429',
  labelText: 'http://vocab.getty.edu/aat/300048722',
  height: 'http://vocab.getty.edu/aat/300055644',
  width: 'http://vocab.getty.edu/aat/300055647',
  centimeters: 'http://vocab.getty.edu/aat/300379098',
} as const;
