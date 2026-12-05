export interface Env {
  EMAIL?: any; // Cloudflare Email Service Binding
  SECRETS_KV: {
    get: (key: string) => Promise<string | null>;
  };
  [key: string]: any;
}
