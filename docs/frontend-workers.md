
## Custom domains, not routes

A **route** is a URL pattern inside a zone: `crm.nasven.com/*`. A **custom
domain** binds the hostname itself to the Worker, and Cloudflare then owns the
DNS record and the certificate.

Custom domains are the right mechanism here, and the reason is not theoretical:
on 24-11-2026 the `nasven.com/*` and `www.nasven.com/*` routes **disappeared from
the zone on their own**, with no error and no warning. `nasven.com` simply
stopped working. A custom domain cannot fail that way — it is a property of the
Worker, not a pattern the zone has to keep.

### How to attach one

Dashboard (fastest):

```
Workers & Pages → <worker> → Settings → Domains & Routes
  → Add → Custom domain → <hostname> → Add domain
```

Through code, which is what the repository should carry (Rule 05 §2.1 — deploys
come from config, not from a dashboard):

```jsonc
"routes": [
  { "pattern": "books.nasven.com", "custom_domain": true }
]
```

Then `npx wrangler deploy` creates the domain, the DNS record and the
certificate in one step.

`infrastructure/cloudflare/wrangler.jsonc` already carries this for
`api.nasven.com`. The same two lines belong in each app's `wrangler.jsonc`.

### What is attached today

| Hostname | Worker |
|---|---|
| `www.nasven.com` | nasven-web-nasven-site |
| `api.nasven.com` | nasven-core-api |

The rest still go through routes and should be moved to custom domains.
