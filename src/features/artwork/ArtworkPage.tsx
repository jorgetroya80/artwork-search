import { useParams } from '@tanstack/react-router';

import { Layout } from '../../components/layout/Layout';

// Placeholder until the detail page lands (PLAN-artwork-detail T6).
export function ArtworkPage() {
  const { id } = useParams({ from: '/artworks/$id' });

  return (
    <Layout>
      <div className="mx-auto w-full max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-semibold">Artwork {id}</h1>
      </div>
    </Layout>
  );
}
