# Position2 Full-Funnel Dashboard

A production-quality Next.js (App Router, TypeScript) shell for external Position2 client users. It triggers a streamed workflow run server-side, extracts a pre-rendered HTML dashboard from the stream, and presents that HTML verbatim inside a polished shell — with a manual **Sync Now** control to pull fresh data on demand.

## Features

- Server-side streamed workflow execution (SSE and NDJSON framing supported), 150s timeout, one retry on network/5xx errors
- Verbatim dashboard rendering (inline `<style>`, `<script>`, and SVG charts preserved), with inline scripts re-executed after each mount/resync
- Slim sticky shell bar with an accessible, keyboard-operable Sync Now button and inline Syncing… pill
- "Last synced" timestamp always shown in IST (Asia/Kolkata)
- Fully designed loading, syncing, error, and empty states
- Single in-flight sync lock so impatient clicking cannot fan out expensive upstream runs
- Arena `emailId` gate via middleware; no database, no analytics, no third-party scripts

## Tech stack

- Next.js ^15.3.3 (App Router) · React ^19 · TypeScript (strict) · Tailwind CSS v3 (utilities only, preflight disabled so shell styles never cascade into the embedded dashboard)

## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in real values
npm run dev
```

Open `http://localhost:3000/?emailId=client@example.com` — the Arena gate requires `emailId` on the URL (it is persisted in a cookie afterwards).

## Environment variables (server-side only)

| Variable | Description |
| --- | --- |
| `FUNNEL_WORKFLOW_URL` | Workflow execute endpoint |
| `FUNNEL_API_KEY` | Workflow API key (never exposed to the browser) |
| `FUNNEL_WORKFLOW_INPUT` | Configured input string sent to the workflow |

Add all three to `.env.local` for development and to the Vercel project environment variables for deployment. If any is missing at runtime, the app renders a friendly error state — it never crashes the route.

## Operational notes

- Every page load and every Sync Now click triggers a fresh ~1-minute streamed workflow run. The loading/syncing states are designed to make that wait feel intentional.
- Verify the live stream framing (SSE vs NDJSON) against a real response the first time this is wired up; the parser in `lib/funnel.ts` handles both styles plus a raw-text fallback.
- "Last synced" lives in client memory only and resets on a hard reload — expected per the no-database constraint.

## Deploy

Deploy to Vercel, set the three environment variables, and embed as `https://<app>/?emailId=client@example.com`. The app sends `Content-Security-Policy: frame-ancestors *` so it can be iframed cross-origin.
