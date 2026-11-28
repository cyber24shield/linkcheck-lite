# LinkCheck Lite

A lightweight website availability checker built with Cloudflare Workers and static HTML. It checks public HTTP/HTTPS websites, displays HTTP status and response time, and keeps the six latest checks in browser storage.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local address printed by Wrangler.

## API

Health check:

```bash
curl http://localhost:8787/api/health
```

Check a website:

```bash
curl -X POST http://localhost:8787/api/check \
  -H "content-type: application/json" \
  -d '{"url":"https://example.com"}'
```

The check endpoint accepts a JSON body with a `url` field. Only HTTP and HTTPS URLs are accepted. Localhost and common private IP address ranges are rejected. Redirects are not followed.

## Deploy to Cloudflare Workers

1. Import this GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**.
2. Use the repository's `main` branch.
3. If a build command is required, use `npm install`. No separate output directory is needed; Wrangler deploys the Worker and static assets from `public/`.
4. Deploy the Worker.

You can also deploy from a terminal:

```bash
npm install
npx wrangler login
npm run deploy
```

## Security note

This is an MVP and learning project, not a hardened public URL-scanning service. Do not expose it to untrusted high-volume use without rate limiting, abuse monitoring, and stronger destination-IP/egress protections. URL checks can be abused as a network proxy if destination validation is insufficient.

## License

MIT
