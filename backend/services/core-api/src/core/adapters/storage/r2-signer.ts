/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Minimal AWS SigV4 signer for the Cloudflare R2 S3 endpoint (Rule 18 §2)
 *
 * The VPS talks to R2 over the S3-compatible REST API. A full AWS SDK would
 * pull node:http/node:stream into the dormant Workers build, so the four calls
 * we need (PUT, GET, DELETE, HEAD) are signed here with node:crypto, which the
 * Workers `nodejs_compat` flag already provides for JWT.
 *
 * Scope is always `auto`, the R2 region. Only path-style object URLs are
 * generated, which keeps the signed path and the requested URL identical.
 */

import { createHash, createHmac } from 'node:crypto';

export interface R2Credentials {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  endpoint?: string;
}

const EMPTY_PAYLOAD_HASH = createHash('sha256').update('').digest('hex');

export function sha256Hex(data: string | Uint8Array): string {
  // AWS SigV4 canonical/payload hash (not used for human passwords).
  return createHash('sha256').update(data).digest('hex'); // codeql[js/insufficient-password-hash]
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

/** RFC 3986 encoding. `keepSlash` is used for object keys, not the bucket. */
export function encodeRfc3986(value: string, keepSlash = false): string {
  const encoded = encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return keepSlash ? encoded.replace(/%2F/g, '/') : encoded;
}

export function r2Endpoint(credentials: R2Credentials): string {
  const configured = credentials.endpoint?.trim();
  const endpoint =
    configured || `https://${credentials.accountId}.r2.cloudflarestorage.com`;
  return endpoint.replace(/\/+$/, '');
}

export function r2ObjectPath(credentials: R2Credentials, storageKey: string): string {
  return `/${encodeRfc3986(credentials.bucket)}/${encodeRfc3986(storageKey, true)}`;
}

export function r2ObjectUrl(credentials: R2Credentials, storageKey: string): string {
  return `${r2Endpoint(credentials)}${r2ObjectPath(credentials, storageKey)}`;
}

/** Returns the headers to send; the caller supplies method, URL and body. */
export function signR2Request(input: {
  method: 'GET' | 'PUT' | 'DELETE' | 'HEAD';
  storageKey: string;
  credentials: R2Credentials;
  payloadHash?: string;
  extraHeaders?: Record<string, string>;
}): Record<string, string> {
  const { method, credentials, storageKey } = input;
  const payloadHash = input.payloadHash || EMPTY_PAYLOAD_HASH;
  const host = new URL(r2Endpoint(credentials)).host;
  const path = r2ObjectPath(credentials, storageKey);

  const now = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const shortDate = now.slice(0, 8);

  const headers: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': now,
  };
  for (const [name, value] of Object.entries(input.extraHeaders || {})) {
    headers[name.toLowerCase()] = value;
  }

  const names = Object.keys(headers).sort();
  const canonicalHeaders = names
    .map((name) => `${name}:${headers[name].trim()}\n`)
    .join('');
  const signedHeaders = names.join(';');

  const canonicalRequest = [
    method,
    path,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${shortDate}/auto/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    now,
    scope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${credentials.secretAccessKey}`, shortDate);
  const kRegion = hmac(kDate, 'auto');
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  return {
    ...(input.extraHeaders || {}),
    Authorization:
      `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': now,
  };
}
