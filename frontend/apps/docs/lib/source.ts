import { loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';

/**
 * Fumadocs source over backend/docs/*.md.
 * next.config.ts mirrors backend/docs into ./content/docs at load time
 * (macro plugin only compiles modules inside the project root), and the
 * macro `defineDocs` call below is transformed by the bundler plugin.
 * Pages live under /docs/<slug>; collection root (index.md) is /docs.
 */
const docs = defineDocs({
  dir: './content/docs',
});

export const source = loader({
  baseUrl: '/docs',
  source: docs.toFumadocsSource(),
});
