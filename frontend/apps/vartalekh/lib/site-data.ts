import { cache } from 'react';
import { vartalekhFetch } from './api-client';

/**
 * Server-side site chrome data (settings + navigation). `cache()` dedupes
 * within a single render pass, so Navbar + Footer on the same page share
 * one fetch instead of each issuing their own. The API layer also sends
 * CDN cache headers, and pages set `revalidate`, so repeat visits are
 * cheap. Previously Navbar/Footer fetched client-side on every page.
 */
export const getSettings = cache(async () => {
  try {
    const res = await vartalekhFetch('/settings');
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as any;
  } catch {
    return null;
  }
});

export const getNavigation = cache(async () => {
  try {
    const res = await vartalekhFetch('/navigation');
    if (!res.ok) return [] as any[];
    const data: any = await res.json().catch(() => []);
    return Array.isArray(data) ? data : [];
  } catch {
    return [] as any[];
  }
});
