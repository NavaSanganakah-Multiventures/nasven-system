// OpenNext adapter config — packages the standalone Next build as a Worker.
// The deploy workflow generates wrangler.jsonc and overwrites this if needed
// (account app pattern); no wrangler config is committed in this app.
import { defineCloudflareConfig } from '@opennextjs/cloudflare';

export default defineCloudflareConfig();
