import { turnstileSetting } from '../config/env';
import { getBindings } from './bindings';

export function turnstileConfig() {
  const value = (key: 'TURNSTILE_SECRET_KEY' | 'TURNSTILE_SITE_KEY' | 'TURNSTILE_HOSTNAMES') => {
    const setting = getBindings()[key] ?? turnstileSetting(key);
    return typeof setting === 'string' ? setting.trim() : '';
  };
  const secret = value('TURNSTILE_SECRET_KEY');
  const siteKey = value('TURNSTILE_SITE_KEY');
  const hosts = value('TURNSTILE_HOSTNAMES').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (!secret || !siteKey || !hosts.length || siteKey === secret) return null;
  return {secret, siteKey, hosts};
}
