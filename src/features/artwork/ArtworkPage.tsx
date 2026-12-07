import { useParams } from '@tanstack/react-router';

import { fromShortId, useArtwork } from '../../api/rijksmuseum';
import { Layout } from '../../components/layout/Layout';
import { ArtworkFacts } from './ArtworkFacts';

export function ArtworkPage() {
  const { id } = useParams({ from: '/artworks/$id' });
  const { data: artwork } = useArtwork(fromShortId(id));

  return <Layout>{artwork ? <ArtworkFacts artwork={artwork} /> : null}</Layout>;
}
