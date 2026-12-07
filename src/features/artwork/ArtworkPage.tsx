import { useParams, useSearch } from '@tanstack/react-router';

import { fromShortId, useArtwork } from '../../api/rijksmuseum';
import { Layout } from '../../components/layout/Layout';
import { ArtworkFacts } from './ArtworkFacts';
import { ArtworkStage } from './ArtworkStage';

export function ArtworkPage() {
  const { id } = useParams({ from: '/artworks/$id' });
  const { q } = useSearch({ from: '/artworks/$id' });
  const { data: artwork } = useArtwork(fromShortId(id));

  return (
    <Layout hideHeaderOnPhone>
      <ArtworkStage artwork={artwork} q={q} />
      {artwork ? <ArtworkFacts artwork={artwork} /> : null}
    </Layout>
  );
}
