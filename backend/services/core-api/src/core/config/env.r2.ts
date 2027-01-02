/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare R2 settings (kept out of env.ts, Rule 12; sibling of
 * env.integrations.ts, so it may read process.env under Rule 18).
 *
 * Two buckets: `R2_BUCKET` is private (`private/` keys, no public access) and
 * `R2_PUBLIC_BUCKET` holds only `public/` keys, served from the custom domain
 * `R2_PUBLIC_BASE_URL`. Unset `R2_PUBLIC_BUCKET` means public uploads fail closed.
 * `R2_SINGLE_BUCKET_TRANSITIONAL=true` is a VPS-only switch that sends `public/`
 * keys to `R2_BUCKET` (the old single-bucket layout); Cloud Run refuses it.
 */

export const r2Env = {
  R2_ACCOUNT_ID: (process.env.R2_ACCOUNT_ID || '').trim(),
  R2_ACCESS_KEY_ID: (process.env.R2_ACCESS_KEY_ID || '').trim(),
  R2_SECRET_ACCESS_KEY: (process.env.R2_SECRET_ACCESS_KEY || '').trim(),
  R2_BUCKET: (process.env.R2_BUCKET || 'nasven-media').trim(),
  R2_PUBLIC_BUCKET: (process.env.R2_PUBLIC_BUCKET || '').trim(),
  R2_SINGLE_BUCKET_TRANSITIONAL: process.env.R2_SINGLE_BUCKET_TRANSITIONAL === 'true',
  R2_ENDPOINT: (process.env.R2_ENDPOINT || '').trim(),
  R2_PUBLIC_BASE_URL: (process.env.R2_PUBLIC_BASE_URL || '').trim(),
};
