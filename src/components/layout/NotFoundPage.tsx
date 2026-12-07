import { Link } from '@tanstack/react-router';

import { Layout } from './Layout';

export function NotFoundPage() {
  return (
    <Layout>
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-16">
        <h1 className="text-4xl font-extrabold tracking-tight">
          Page not found
        </h1>
        <p className="text-fg-muted">This page does not exist.</p>
        <Link to="/" className="font-mono text-sm uppercase underline">
          Search the collection
        </Link>
      </div>
    </Layout>
  );
}
