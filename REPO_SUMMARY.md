# Repository Summary: Position2 Full-Funnel Dashboard

> Auto-maintained by Sim Development. Last updated: 2026-08-12T12:05:23.874Z.

## Overview

A production-quality Next.js App Router shell that triggers a streamed Arena workflow run server-side, extracts a pre-rendered HTML dashboard from the stream, renders it verbatim (including inline scripts and SVG charts), and offers a manual Sync Now control with IST last-synced tracking.

**Repository:** `p2-funnel-dashboard`  
**File count:** 32

## Features

- Server-side streamed workflow execution (SSE and NDJSON framing supported) with 150s timeout and single retry on network/5xx
- Verbatim dashboard rendering via dangerouslySetInnerHTML with post-mount inline <script> re-execution guarded against strict-mode double runs
- Slim sticky Position2 shell bar with accessible, keyboard-operable Sync Now button and inline Syncing… pill
- Last synced timestamp always rendered in Asia/Kolkata (IST) regardless of viewer timezone
- Four fully designed states: branded loading with elapsed counter, non-blocking syncing, error card, and empty/malformed card
- Single in-flight sync lock on the API route to prevent fan-out of expensive upstream runs
- Arena emailId gate via middleware, cookie persistence, and polished access-denied page
- No database, no analytics, secrets never reach the browser, noindex/nofollow metadata

## Tech Stack

- Next.js ^15.3.3 (App Router)
- React ^19.0.0
- Tailwind CSS v3
- TypeScript
- Prisma + PostgreSQL (Neon on Vercel)

## Infrastructure

- **Neon project ID:** `fancy-dream-30388399` — managed by Sim Development; do not delete or replace
- **DATABASE_URL:** set on Vercel when Neon is connected — do not commit real credentials

## Routes & Pages

- `/` — `app/page.tsx`
- `/access-denied` — `app/access-denied/page.tsx`

## Database Models

- `AppSetting`

## File Inventory

### App pages

- `app/access-denied/page.tsx`
- `app/arena-ds-tokens.css`
- `app/error.tsx`
- `app/globals.css`
- `app/icon.svg`
- `app/layout.tsx`
- `app/loading.tsx`
- `app/not-found.tsx`
- `app/page.tsx`

### API routes

- `app/api/sync/route.ts`

### Components

- `components/DashboardClient.tsx`
- `components/HtmlRenderer.tsx`
- `components/LoadingState.tsx`
- `components/arena-email-provider.tsx`

### Libraries

- `lib/arena-email-constants.ts`
- `lib/arena-email.ts`
- `lib/format.ts`
- `lib/funnel.ts`
- `lib/prisma.ts`
- `lib/types.ts`
- `prisma/schema.prisma`

### Config

- `.env.example`
- `.gitignore`
- `middleware.ts`
- `next-env.d.ts`
- `next.config.ts`
- `package.json`
- `postcss.config.mjs`
- `tailwind.config.ts`
- `tsconfig.json`

### Other

- `README.md`
- `REPO_SUMMARY.md`

## Complete File Index

- `.env.example`
- `.gitignore`
- `README.md`
- `REPO_SUMMARY.md`
- `app/access-denied/page.tsx`
- `app/api/sync/route.ts`
- `app/arena-ds-tokens.css`
- `app/error.tsx`
- `app/globals.css`
- `app/icon.svg`
- `app/layout.tsx`
- `app/loading.tsx`
- `app/not-found.tsx`
- `app/page.tsx`
- `components/DashboardClient.tsx`
- `components/HtmlRenderer.tsx`
- `components/LoadingState.tsx`
- `components/arena-email-provider.tsx`
- `lib/arena-email-constants.ts`
- `lib/arena-email.ts`
- `lib/format.ts`
- `lib/funnel.ts`
- `lib/prisma.ts`
- `lib/types.ts`
- `middleware.ts`
- `next-env.d.ts`
- `next.config.ts`
- `package.json`
- `postcss.config.mjs`
- `prisma/schema.prisma`
- `tailwind.config.ts`
- `tsconfig.json`

## Latest Change

- **Updated at:** 2026-08-12T12:05:23.874Z
- **Request:** Build a production-quality Next.js (App Router, TypeScript) app called Position2 Full-Funnel Dashboard for external client users. Its single job is to trigger a workflow run, consume its streamed output, extract a pre-rendered HTML dashboard from it, and present that HTML verbatim inside a polished, dependable shell — with a manual "Sync Now" control the client can use to pull fresh data on demand.

## Data source

Call this API server-side only — the key must never reach the browser, and the workflow URL should not appear in any client-visible response, console log, or error message.

```
POST https://agent.thearena.ai/api/workflows/db634902-094d-4574-90bc-bda4540cdef3/execute
Headers:
  X-API-Key: <server-side secret>
  Content-Type: application/json
Body:
  {
    "input": "<configured input string>",
    "stream": true,
    "selectedOutputs": ["injectdata.result"]
  }
```

Store as environment variables `FUNNEL_WORKFLOW_URL`, `FUNNEL_API_KEY`, and `FUNNEL_WORKFLOW_INPUT`. Read them with `process.env` on the server only. Add all three to `.env.local`, `.env.example` (key and input redacted), and the Vercel project environment variables. If any is missing at runtime, render the error state — never crash the route.

## Response handling — streaming envelope

The request is made with `"stream": true`, so the response body is a stream, not a single JSON blob. Be defensive and implement this robustly:

1. Consume the response body via its `ReadableStream` reader, decoding chunks with `TextDecoder`.
2. Support both plausible framing styles, since the exact framing should be verified against the live response the first time this is wired up:
   - **SSE-style**: lines prefixed `data: ` followed by a JSON payload, events separated by blank lines.
   - **NDJSON-style**: one JSON object per newline-delimited chunk.
3. For each parsed JSON event, look for the output keyed by `injectdata.result` (check both a flat key `"injectdata.result"` and a nested `{ injectdata: { result: ... } }` shape). If the workflow streams the result incrementally (deltas/tokens), concatenate them in order until the stream closes or a terminal/"done" event is seen.
4. Once you have the final `injectdata.result` value, deep-search it for the first string containing both `<` and `</` (it may already be the HTML string directly, or may be one level of JSON nesting deeper, e.g. `{ html: "..." }`).
5. As a safety net, also accumulate the full raw decoded text of the entire stream. If step 3–4 doesn't yield usable HTML, run the same deep-search across the full accumulated text as a fallback before giving up.
6. Timeout: `AbortSignal.timeout(150000)`. Streamed workflow runs are genuinely slow — treat 60–120 seconds as normal, not an error.
7. Retry once on network error or 5xx with a 3-second backoff. Never retry on 401 or 403; surface those as an authentication failure.
8. Log failures server-side with status and a truncated body. Never leak the API key, the endpoint URL, the workflow ID, or a stack trace to the client.

## Rendering the dashboard — non-negotiable

- Render the extracted markup verbatim via `dangerouslySetInnerHTML`. Do not sanitize, reformat, restyle, re-theme, minify, or inject your own typography, colors, spacing, or containers into it.
- It is a full document with inline `<style>`, inline `<script>`, and inline SVG charts. Preserve all of it. Strip only the outer `<html>`/`<head>`/`<body>` wrapper tags if present, keeping everything inside them.
- Inline scripts set via `innerHTML` do not execute. After mount, in a client component, walk the injected subtree and for each `<script>` create a fresh `document.createElement('script')`, copy its `textContent` (and `src` if present), append it to `document.body`, then remove the original. Run exactly once per HTML payload, guarded against React strict-mode double invocation, and re-run cleanly each time a new sync replaces the HTML, so charts never draw twice or fail to draw after a resync.
- Do not import Tailwind preflight, a CSS reset, or any global stylesheet that could cascade into the embedded markup. Scope every style you write to your own shell elements only — CSS modules, or a unique `.p2shell-` class prefix.
- Full-bleed: `html, body { margin: 0; height: 100%; }`, no max-width clamp on the dashboard, no double scrollbars.

## Application shell

A slim, professional top bar above the dashboard, max 56px tall, visually neutral so it never competes with the dashboard's own design:

- **Left**: "Position2" wordmark, a subtle divider, then "Full-Funnel Dashboard".
- **Right**: a **"Sync Now"** button (icon + label). Clicking it triggers a fresh workflow run via the refresh route and updates the displayed dashboard in place when it completes. It is fully keyboard-operable with an accessible label, disables itself while a sync is in progress, and shows a small inline "Syncing…" pill next to it during that time.
- Sticky to the top, dashboard scrolls beneath it, subtle bottom border, no heavy shadow.
- Responsive: on narrow viewports collapse to the wordmark plus the Sync Now button, and let the dashboard scroll horizontally rather than squashing it. The embedded charts must remain legible on tablet and phone.

Directly below the top bar, in a slim secondary strip, show:

- **"Last synced: `<DD Mon YYYY, hh:mm AM/PM>` IST"** — always rendered in Asia/Kolkata time regardless of the viewer's own timezone, since this is an internal freshness indicator for the client. Update it the moment a sync (initial load or manual) successfully completes. Since there is no persistence, this timestamp reflects the current server session only and is expected to reset on a hard page reload — that's acceptable per the no-database constraint.

## States — all four designed, none a bare string

1. **Loading** (first load, no dashboard yet) — centered branded state: small Position2 wordmark, indeterminate progress indicator, headline "Building your dashboard", subtext "Pulling live data — this usually takes about a minute", plus a slow elapsed-seconds counter so the wait feels tracked. Fade content in with no layout shift.
2. **Syncing** (Sync Now clicked, dashboard already present) — keep the current dashboard fully visible and interactive; show only the small inline "Syncing…" pill next to the Sync Now button, with the button disabled. Never blank out data the user is already reading. On success, swap in the new HTML, re-run the script-execution pass, and update the "Last synced" timestamp. On failure, leave the existing dashboard untouched and surface a small non-blocking inline error near the Sync Now button (not the full error card) — the client should never lose a working dashboard because a resync failed.
3. **Error** (initial load fails) — centered card: neutral icon, headline "We couldn't load the dashboard right now", one plain-English sentence distinguishing network/timeout, authentication, and upstream-failure cases, a primary "Try again" button, and a muted line with the attempt timestamp (in IST). No status codes, URLs, stack traces, or internal names in client-visible text.
4. **Empty or malformed** — if the call succeeds but yields no usable HTML, show the error card reading "The dashboard returned no data" with the retry button.

## Routes

- `app/page.tsx` — server component, triggers the initial workflow run (no caching — this must always be a live run), hands the resulting HTML and initial "last synced" timestamp to the client renderer.
- `app/api/sync/route.ts` — `POST`, re-calls the workflow (same streaming logic as above) and returns `{ html, fetchedAt }`, where `fetchedAt` is an ISO timestamp the client formats into IST. Allow only one in-flight request at a time per instance and reject concurrent calls with a friendly message, so impatient clicking of "Sync Now" cannot fan out expensive upstream runs.
- `app/loading.tsx` — the branded loading state above.
- `app/error.tsx` and `app/not-found.tsx` — styled to match the error card, never Next.js defaults.

## Production polish

- Metadata: title "Position2 Full-Funnel Dashboard", a real description, `robots: noindex, nofollow` because this is client-confidential, and a favicon.
- Accessibility: semantic landmarks around the shell, `aria-live="polite"` on state changes (loading → loaded, syncing → synced, sync errors), visible focus rings, Sync Now button fully keyboard-operable, WCAG AA contrast on all shell text, `prefers-reduced-motion` respected.
- Zero hydration warnings, zero console errors or warnings in normal operation, TypeScript strict with no `any` in app code, no unused dependencies, `npm run build` passing clean.
- Correct viewport meta, no 100vh jump on mobile Safari, no horizontal overflow caused by the shell itself.

## Constraints

- No database — no Neon, no Prisma, no persistence. "Last synced" state lives in memory/client state only.
- No authentication beyond the standard Arena `emailId` gate.
- No analytics, no third-party scripts, no telemetry.
- One page, one initial-load route, one sync route, no extra nav, no invented dashboard components of your own beyond the shell described above.

---

Set the block to Generate New App with repo name `funnel-dashboard`. Operational notes: every page load and every "Sync Now" click triggers a fresh ~1-minute streamed workflow run — that's expected behavior here since freshness is the point of the manual sync, but the loading/syncing states must make that wait feel intentional rather than broken. Verify the actual stream framing (SSE vs NDJSON) against a live response before finalizing the parser, and adjust the parsing logic in `app/api/sync/route.ts` and `app/page.tsx` accordingly if it differs from the two styles assumed above. Arena apps gate on `emailId` from the parent URL, so embed as `https://<app>/?emailId=client@example.com`.
