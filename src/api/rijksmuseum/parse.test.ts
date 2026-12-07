import { describe, expect, it } from 'vitest';

import digitalObject from '../../test/fixtures/digital-500711199912110510799100.json';
import nightWatch from '../../test/fixtures/object-200107928.json';
import rembrandt from '../../test/fixtures/person-2103429.json';
import visualItem from '../../test/fixtures/visual-202107928.json';
import { AAT } from './constants';
import {
  pickArtists,
  pickDateRange,
  pickDescription,
  pickDigitalObjectIds,
  pickDimensions,
  pickImageUrl,
  pickMaterial,
  pickObjectNumber,
  pickPreferredName,
  pickVisualItemIds,
  pickWorkType,
  toImageUrl,
  toThumbnailUrl,
} from './parse';

const DUTCH = 'http://vocab.getty.edu/aat/300388256';
const LANGUAGE_IDS = { en: AAT.english, nl: DUTCH };

const name = (
  content: string,
  language: 'en' | 'nl' | null,
  isPreferred = false
) => ({
  type: 'Name',
  content,
  language: language ? [{ id: LANGUAGE_IDS[language] }] : [],
  classified_as: isPreferred ? [{ id: AAT.preferredTerm }] : [],
});

const entityWithNames = (...names: ReturnType<typeof name>[]) => ({
  identified_by: names,
});

describe('pickPreferredName', () => {
  it('picks the preferred English title of The Night Watch', () => {
    expect(pickPreferredName(nightWatch)).toBe(
      'The Night Watch Militia Company of District II under the Command of Captain Frans Banninck Cocq'
    );
  });

  it('picks the preferred English artist name, not an inverted one', () => {
    expect(pickPreferredName(rembrandt)).toBe('Rembrandt van Rijn');
  });

  it('falls back to any English name', () => {
    const entity = entityWithNames(
      name('Preferred Dutch', 'nl', true),
      name('Any English', 'en')
    );

    expect(pickPreferredName(entity)).toBe('Any English');
  });

  it('falls back to the preferred name in any language', () => {
    const entity = entityWithNames(
      name('Other Dutch', 'nl'),
      name('Preferred Dutch', 'nl', true)
    );

    expect(pickPreferredName(entity)).toBe('Preferred Dutch');
  });

  it('falls back to the first name', () => {
    const entity = entityWithNames(name('First', null), name('Second', 'nl'));

    expect(pickPreferredName(entity)).toBe('First');
  });

  it('ignores identifiers and returns null without names', () => {
    const entity = {
      identified_by: [{ type: 'Identifier', content: 'SK-C-5' }],
    };

    expect(pickPreferredName(entity)).toBeNull();
  });
});

describe('Night Watch fixture', () => {
  it('gives the object number', () => {
    expect(pickObjectNumber(nightWatch)).toBe('SK-C-5');
  });

  it('gives the date range of 1642', () => {
    expect(pickDateRange(nightWatch)).toEqual({
      start: '1642-01-01T00:00:00Z',
      end: '1642-12-31T23:59:59Z',
    });
  });

  it('gives the artist with the English name from notation', () => {
    expect(pickArtists(nightWatch)).toEqual([
      { id: 'https://id.rijksmuseum.nl/2103429', name: 'Rembrandt van Rijn' },
    ]);
  });

  it('gives the type of work', () => {
    expect(pickWorkType(nightWatch)).toBe('painting');
  });

  it('gives the English label text as the description', () => {
    expect(pickDescription(nightWatch)).toMatch(
      /^Rembrandt’s largest, most famous canvas was made for the Arquebusiers guild hall/
    );
  });

  it('gives the English materials statement', () => {
    expect(pickMaterial(nightWatch)).toBe('oil on canvas');
  });

  it('gives height × width in cm, ignoring the weights', () => {
    expect(pickDimensions(nightWatch)).toBe('379.5 × 453.5 cm');
  });

  it('follows the image chain to the IIIF URL', () => {
    expect(pickVisualItemIds(nightWatch)).toEqual([
      'https://id.rijksmuseum.nl/202107928',
    ]);
    expect(pickDigitalObjectIds(visualItem)).toEqual([
      'https://id.rijksmuseum.nl/500711199912110510799100',
    ]);
    expect(pickImageUrl(digitalObject)).toBe(
      'https://iiif.micr.io/PJEZO/full/max/0/default.jpg'
    );
  });
});

describe('pickArtists', () => {
  const artist = (id: string, notation?: object[]) => ({
    id: `https://id.rijksmuseum.nl/${id}`,
    notation,
  });

  it('reads artists from produced_by and its parts without duplicates', () => {
    const object = {
      produced_by: {
        carried_out_by: [artist('1')],
        part: [
          { carried_out_by: [artist('2')] },
          { carried_out_by: [artist('1')] },
        ],
      },
    };

    expect(pickArtists(object).map(({ id }) => id)).toEqual([
      'https://id.rijksmuseum.nl/1',
      'https://id.rijksmuseum.nl/2',
    ]);
  });

  it('gives a null name when notation has no English value', () => {
    const object = {
      produced_by: {
        carried_out_by: [
          artist('1', [{ '@language': 'nl', '@value': 'anoniem' }]),
          artist('2'),
          artist('3', [{ '@language': 'en', '@value': 42 }]),
        ],
      },
    };

    expect(pickArtists(object).map(({ name }) => name)).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe('pickImageUrl', () => {
  const digitalObjectWith = (...urls: string[]) => ({
    access_point: urls.map((id) => ({ id, type: 'DigitalObject' })),
  });

  it.each([
    ['javascript:alert(1)'],
    ['http://iiif.micr.io/PJEZO/full/max/0/default.jpg'],
    ['data:image/png;base64,AAAA'],
    ['//iiif.micr.io/PJEZO/full/max/0/default.jpg'],
    ['not a url'],
  ])('gives null for a URL that is not https: %s', (url) => {
    expect(pickImageUrl(digitalObjectWith(url))).toBeNull();
  });

  it('picks the first https URL', () => {
    expect(
      pickImageUrl(
        digitalObjectWith(
          'http://example.com/a.jpg',
          'https://iiif.micr.io/PJEZO/full/max/0/default.jpg'
        )
      )
    ).toBe('https://iiif.micr.io/PJEZO/full/max/0/default.jpg');
  });
});

describe('toImageUrl', () => {
  it('asks IIIF for the given width', () => {
    expect(
      toImageUrl('https://iiif.micr.io/PJEZO/full/max/0/default.jpg', 1200)
    ).toBe('https://iiif.micr.io/PJEZO/full/1200,/0/default.jpg');
  });

  it('keeps a URL that is not a full-size IIIF URL', () => {
    expect(toImageUrl('https://example.com/image.jpg', 1200)).toBe(
      'https://example.com/image.jpg'
    );
  });
});

describe('toThumbnailUrl', () => {
  it('asks IIIF for a 400 px wide image', () => {
    expect(
      toThumbnailUrl('https://iiif.micr.io/PJEZO/full/max/0/default.jpg')
    ).toBe('https://iiif.micr.io/PJEZO/full/400,/0/default.jpg');
  });

  it('keeps a URL that is not a full-size IIIF URL', () => {
    expect(toThumbnailUrl('https://example.com/image.jpg')).toBe(
      'https://example.com/image.jpg'
    );
  });
});

describe('missing or malformed fields', () => {
  it.each([[{}], [{ identified_by: 'x', produced_by: 1, shows: {} }]])(
    'gives null or [] and never throws: %o',
    (entity) => {
      expect(pickPreferredName(entity)).toBeNull();
      expect(pickObjectNumber(entity)).toBeNull();
      expect(pickDateRange(entity)).toEqual({ start: null, end: null });
      expect(pickArtists(entity)).toEqual([]);
      expect(pickVisualItemIds(entity)).toEqual([]);
      expect(pickDigitalObjectIds(entity)).toEqual([]);
      expect(pickImageUrl(entity)).toBeNull();
      expect(pickWorkType(entity)).toBeNull();
      expect(pickDescription(entity)).toBeNull();
      expect(pickMaterial(entity)).toBeNull();
      expect(pickDimensions(entity)).toBeNull();
    }
  );
});

const CM = 'http://vocab.getty.edu/aat/300379098';
const MM = 'http://vocab.getty.edu/aat/300379097';

const dimension = (aat: string, value: string, unit = CM) => ({
  type: 'Dimension',
  classified_as: [
    { equivalent: [{ id: `http://vocab.getty.edu/aat/${aat}` }] },
  ],
  value,
  unit: { id: unit },
});

describe('pickDimensions', () => {
  it('needs both height and width', () => {
    expect(
      pickDimensions({ dimension: [dimension('300055644', '10')] })
    ).toBeNull();
  });

  it('gives null when a dimension is not in cm', () => {
    expect(
      pickDimensions({
        dimension: [
          dimension('300055644', '10'),
          dimension('300055647', '20', MM),
        ],
      })
    ).toBeNull();
  });
});

const label = (content: string, language: 'en' | 'nl') => ({
  type: 'LinguisticObject',
  language: [{ id: LANGUAGE_IDS[language] }],
  part: [
    {
      type: 'LinguisticObject',
      content,
      classified_as: [{ id: 'http://vocab.getty.edu/aat/300048722' }],
    },
  ],
});

describe('pickDescription', () => {
  it('ignores a label in another language', () => {
    expect(
      pickDescription({ subject_of: [label('Een doek', 'nl')] })
    ).toBeNull();
  });

  it('picks the English label among others', () => {
    expect(
      pickDescription({
        subject_of: [label('Een doek', 'nl'), label('A canvas', 'en')],
      })
    ).toBe('A canvas');
  });
});
