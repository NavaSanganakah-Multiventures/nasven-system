# NavaSanganakah Multiventures — Official Website

Official website of **NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED**, built with Next.js 16 (App Router), React 19, Tailwind CSS 4, and TypeScript.

The app runs as a **real Node.js server** (not a static export) on a VPS. API routes, server-side redirects, and dynamic rendering all work.

## Requirements

- Node.js **20.9+** (Node 22 recommended)
- npm 10+
- A Linux VPS with nginx (or another reverse proxy) for production

## Local development

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. The root route redirects to `/en` or `/hi` on the server using the `preferred-lang` cookie or the browser's `Accept-Language` header.

## Environment variables

See [`.env.example`](./.env.example). The important ones:

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For the AI demo | Google AI Studio API key |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash` |
| `GMAIL_USERNAME` | For the contact form | Gmail address used to send notifications |
| `GMAIL_APP_PASSWORD` | For the contact form | Gmail App Password (not the account password) |
| `CONTACT_TO_EMAIL` | No | Recipient, defaults to `GMAIL_USERNAME` |
| `APP_URL` | No | Public site origin for canonical links, sitemap, and robots (defaults to the production domain) |
| `HOSTNAME` | No | Bind address (default `0.0.0.0`) |
| `PORT` | No | Server port (default `3000`) |

If `GEMINI_API_KEY` or the Gmail credentials are missing, the related API returns `503` with a clear message instead of crashing the server.

## Production on a VPS

### 1. Install and build

```bash
git clone <repository-url> /var/www/ns-official-site-nextjs
cd /var/www/ns-official-site-nextjs
npm ci

cp .env.example .env.production
# Edit .env.production and fill in the real keys.

npm run build
npm start
```

`npm run build` produces the standalone server in `.next/standalone` and copies `public/` and `.next/static/` into it. `npm start` loads `.env.production.local`, `.env.local`, `.env.production`, `.env` and starts the server on `0.0.0.0:3000` (override with `HOSTNAME` and `PORT`).

Health check:

```bash
curl http://127.0.0.1:3000/api/health
```

### 2. Run with systemd

Create `/etc/systemd/system/ns-official-site.service`:

```ini
[Unit]
Description=ns-official-site
After=network.target

[Service]
Type=simple
WorkingDirectory=/var/www/ns-official-site-nextjs
ExecStart=/usr/bin/node scripts/start.mjs
Environment=NODE_ENV=production
Environment=HOSTNAME=127.0.0.1
Environment=PORT=3000
Restart=always
RestartSec=5
User=www-data
Group=www-data

[Install]
WantedBy=multi-user.target
```

The unit binds the app to `127.0.0.1`, so only nginx can reach it. Enable and start it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now ns-official-site
sudo systemctl status ns-official-site
```

Environment variables are loaded from `.env.production` by `scripts/start.mjs`; no separate `EnvironmentFile` is needed.

### 3. nginx reverse proxy

```nginx
server {
    listen 80;
    server_name navasanganakah.com www.navasanganakah.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

Enable the site and reload nginx:

```bash
sudo ln -s /etc/nginx/sites-available/ns-official-site /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Keep port `3000` closed in the firewall; only `80` and `443` should be public.

### 4. HTTPS

```bash
sudo apt update
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d navasanganakah.com -d www.navasanganakah.com
```

### 5. Deploy updates

```bash
cd /var/www/ns-official-site-nextjs
git pull --ff-only
npm ci
npm run build
sudo systemctl restart ns-official-site
```

Useful commands:

```bash
sudo journalctl -u ns-official-site -f     # live logs
sudo systemctl restart ns-official-site    # restart after env changes
```

## API routes

| Route | Method | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Liveness/readiness probe |
| `/api/contact` | `POST` | Validates input, rate-limits, sends an email notification |
| `/api/ai/generate` | `POST` | Gemini-powered AI playground used by the homepage |

Both `POST` routes are rate-limited per IP in memory (contact: 5 per 10 min, AI: 10 per hour).

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (standalone output + copied assets) |
| `npm start` | Load env files and start the standalone server on `0.0.0.0` |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types and run the TypeScript check |
| `npm run clean` | Remove `.next` |

## Notes

- Fonts (Inter, Playfair Display, JetBrains Mono) are self-hosted from `public/fonts`, so `next build` never needs access to Google Fonts.
- `client/` and `out/` are old static-export artifacts and are git-ignored.
