import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/source';

/** Full-text search over every backend/docs page (Ctrl+K in the docs UI). */
export const { GET } = createFromSource(source);
export const revalidate = false;
