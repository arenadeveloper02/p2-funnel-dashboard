# Position2 Full-Funnel Dashboard

A single-purpose Next.js (App Router, TypeScript) app for external Position2 client users. It triggers a workflow run server-side, consumes the streamed output, extracts the pre-rendered HTML dashboard from `injectdata.result`, and renders that HTML verbatim inside a polished shell with a manual **Sync Now** control.

## Features

- Server-only workflow execution — the API key and endpoint never reach the browser
- Streaming response parsing (SSE / NDJSON lines) with deep `injectdata.result` extraction and raw-text fallback
- Verbatim dashboard rendering via `dangerouslySetInnerHTML`, with inline `<script>` re-execution after mount
- Manual Sync Now with busy lock, in-place refresh, and inline resync errors that never discard a working dashboard
- Last-synced timestamp rendered in IST (Asia/Kolkata) regardless of viewer timezone
- Branded loading, error, and empty states; `prefers-reduced-motion` respected; WCAG AA shell contrast
- Server-side diagnostics logging (content-type, first 3000 chars of the raw stream, extraction failure reasons) with no secret leakage
- Arena `emailId` gate (middleware + access-denied page) for iframe embedding

## Tech stack

- Next.js ^15.3.3 (App Router) · React ^19 · TypeScript (strict)
- Tailwind CSS v3 (preflight disabled — embedded dashboard HTML must render untouched)
- lucide-react icons

## Configuration

Set these environment variables (see `.env.example`; server-side fallbacks are currently hardcoded per setup request):

- `FUNNEL_WORKFLOW_URL` — workflow execute endpoint
- `FUNNEL_API_KEY` — server-side secret
- `FUNNEL_WORKFLOW_INPUT` — configured input string

## Local setup

```bash
npm install
npm run dev
```

## Deploy notes

- Add `FUNNEL_WORKFLOW_URL`, `FUNNEL_API_KEY`, and `FUNNEL_WORKFLOW_INPUT` to the Vercel project environment variables.
- No persistence — “Last synced” lives in client state only and resets on hard reload (expected).
- The app is embedded in a cross-origin iframe; middleware sets `Content-Security-Policy: frame-ancestors *` and enforces the Arena `emailId` gate.
