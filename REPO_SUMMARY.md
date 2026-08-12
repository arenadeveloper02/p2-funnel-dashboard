# Repository Summary: p2-funnel-dashboard

> Auto-maintained by Sim Development. Last updated: 2026-08-12T12:28:01.333Z.

## Overview

Position2 Full-Funnel Dashboard — live full-funnel marketing performance dashboard rebuilt on demand from the Arena workflow's injectdata.result output.

**Repository:** `p2-funnel-dashboard`  
**File count:** 30

## Features

- Hardcoded Arena workflow endpoint and API key wired to the Sync Now button and initial server load
- Defensive streaming parser supporting SSE-style and NDJSON-style framing with injectdata.result extraction
- Deep-search HTML extraction with raw-text fallback, single retry on network/5xx, no retry on auth failures
- Server-only diagnostics: content-type, raw stream sample, parsed event counts, and extraction failure reasons
- Optional ?debug=1 flag on the sync route surfaces a short non-sensitive debugReason in error responses
- Verbatim dangerouslySetInnerHTML rendering with post-mount inline script re-execution
- Lucide icons (RefreshCw, AlertCircle) on shell controls with full hover/focus/disabled states
- IST last-synced timestamp, branded loading/error/empty states, single in-flight sync guard

## Tech Stack

- Next.js ^15.3.3 (App Router)
- React ^19.0.0
- Tailwind CSS v3
- TypeScript
- Prisma + PostgreSQL (Neon on Vercel)

## Infrastructure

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
- `README.md`
- `REPO_SUMMARY.md`
- `app/access-denied/page.tsx`
- `app/api/sync/route.ts`
- `app/arena-ds-tokens.css`
- `app/error.tsx`
- `app/globals.css`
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

- **Updated at:** 2026-08-12T12:28:01.333Z
- **Request:** Here is the curl which needs to be used:
curl -X POST \
  -H "X-API-Key: $SIM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input":"your data here","stream":true,"selectedOutputs":["injectdata.result"]}' \
  https://agent.thearena.ai/api/workflows/db634902-094d-4574-90bc-bda4540cdef3/execute

Here is the API Key: sk-sim-0e3DyfcuZDSdv3Ya3fYRVLlHRrNCcl7l
Hardcode the API key for now


On click of sync now: We need to hit the API.
Also the data shown in the page should be completely based on the injectdata.result.


Response handling — streaming envelope

The request is made with "stream": true, so the response body is a stream, not a single JSON blob. Be defensive and implement this robustly:

Consume the response body via its ReadableStream reader, decoding chunks with TextDecoder.
Support both plausible framing styles, since the exact framing should be verified against the live response the first time this is wired up:
SSE-style: lines prefixed data:  followed by a JSON payload, events separated by blank lines.
NDJSON-style: one JSON object per newline-delimited chunk.
For each parsed JSON event, look for the output keyed by injectdata.result (check both a flat key "injectdata.result" and a nested { injectdata: { result: ... } } shape). If the workflow streams the result incrementally (deltas/tokens), concatenate them in order until the stream closes or a terminal/"done" event is seen.
Once you have the final injectdata.result value, deep-search it for the first string containing both < and </ (it may already be the HTML string directly, or may be one level of JSON nesting deeper, e.g. { html: "..." }).
As a safety net, also accumulate the full raw decoded text of the entire stream. If step 3–4 doesn't yield usable HTML, run the same deep-search across the full accumulated text as a fallback before giving up.
Timeout: AbortSignal.timeout(150000). Streamed workflow runs are genuinely slow — treat 60–120 seconds as normal, not an error.
Retry once on network error or 5xx with a 3-second backoff. Never retry on 401 or 403; surface those as an authentication failure.
Log failures server-side with status and a truncated body. Never leak the API key, the endpoint URL, the workflow ID, or a stack trace to the client.
Rendering the dashboard — non-negotiable
Render the extracted markup verbatim via dangerouslySetInnerHTML. Do not sanitize, reformat, restyle, re-theme, minify, or inject your own typography, colors, spacing, or containers into it.
It is a full document with inline <style>, inline <script>, and inline SVG charts. Preserve all of it. Strip only the outer <html>/<head>/<body> wrapper tags if present, keeping everything inside them.
Inline scripts set via innerHTML do not execute. After mount, in a client component, walk the injected subtree and for each <script> create a fresh document.createElement('script'), copy its textContent (and src if present), append it to document.body, then remove the original. Run exactly once per HTML payload, guarded against React strict-mode double invocation, and re-run cleanly each time a new sync replaces the HTML, so charts never draw twice or fail to draw after a resync.
Do not import Tailwind preflight, a CSS reset, or any global stylesheet that could cascade into the embedded markup. Scope every style you write to your own shell elements only — CSS modules, or a unique .p2shell- class prefix.
Full-bleed: html, body { margin: 0; height: 100%; }, no max-width clamp on the dashboard, no double scrollbars.
Visual design system (mandatory — do not substitute your own defaults)

The previous build came out visually flat and misaligned. Follow this design system exactly for every shell element (top bar, sync strip, loading state, error card, buttons). This does NOT apply to the embedded dashboard HTML itself, which stays untouched per the rendering rules below.

Font: system UI stack (-apple-system, "Segoe UI", Inter, sans-serif) at a base of 14px for body/meta text, 15px for buttons, 20px for the wordmark. Font weights: 600 for headings/wordmark, 500 for buttons, 400 for body text. Never mix a bold custom brand font with plain system fallbacks — pick one stack and use it everywhere in the shell.
Color tokens (light theme, define as CSS variables in a scoped root class):
--p2-bg: #ffffff
--p2-surface: #f8f9fb
--p2-border: #e4e7ec
--p2-text-primary: #101828
--p2-text-secondary: #667085
--p2-accent: #2563eb
--p2-accent-hover: #1d4ed8
--p2-error: #dc2626
--p2-success: #16a34a
Spacing scale: 4 / 8 / 12 / 16 / 24 / 32 / 48px only — no arbitrary values. The top bar uses 16px horizontal padding and vertical centering via flex, not fixed top/left offsets. Text elements must never touch the viewport edge or each other without at least 8px of gap.
Top bar layout: display: flex; align-items: center; justify-content: space-between; height: 56px; padding: 0 20px; with a 1px solid var(--p2-border) bottom border. The wordmark and subtitle sit in a single flex row with an 8px gap and a 1px vertical divider (var(--p2-border), 16px tall) between them — not two headings stacked with no separation.
Sync strip (below top bar): height 36px, background: var(--p2-surface), padding: 0 20px, flex row, font-size: 13px, color: var(--p2-text-secondary). The "Last synced" text and the Sync Now button/pill both live here with proper alignment — never left-justified text with a disconnected icon floating top-right.
Buttons (Sync Now, Try again): real button styling, not bare text with an icon — padding: 8px 14px; border-radius: 8px; border: 1px solid var(--p2-border); background: var(--p2-bg); font-weight: 500; with a visible hover state (background: var(--p2-surface)), a visible focus ring (outline: 2px solid var(--p2-accent); outline-offset: 2px), and a disabled state (opacity: 0.5; cursor: not-allowed) while syncing. Icon (lucide RefreshCw, spinning during sync) sits left of the label with a 6px gap.
Error/empty card: centered both vertically and horizontally in the full viewport height below the shell (min-height: calc(100vh - 92px); display: flex; align-items: center; justify-content: center;), card itself max-width: 420px; padding: 32px; border-radius: 12px; border: 1px solid var(--p2-border); box-shadow: 0 1px 3px rgba(16,24,40,0.06), 0 1px 2px rgba(16,24,40,0.04); — text center-aligned, icon 32px in var(--p2-error), headline 16px/600, body 14px/400 in var(--p2-text-secondary), generous 12–16px vertical rhythm between icon → headline → body → button → timestamp. Nothing should look like unstyled default browser text.
Loading state: same centered card treatment, using var(--p2-accent) for the progress indicator (a slim animated bar or spinner, not a browser default), with the elapsed-seconds counter directly under the subtext in var(--p2-text-secondary) at 12px.
Use lucide-react for all icons (RefreshCw, AlertCircle, Loader2) — no emoji, no default browser icons, no mismatched icon sets.
Every interactive element needs a real hover + focus + active state. Static, flat, no-affordance elements (like the current Sync Now looking like plain text) are not acceptable.
Diagnostics requirement (to catch "no data" failures during development)

Because the exact stream framing from this workflow endpoint hasn't been confirmed yet, add a temporary, server-only diagnostic path so failures are debuggable instead of silently collapsing into the generic error card:

In app/api/sync/route.ts and the initial server fetch in app/page.tsx, log to the server console (never the client): the response Content-Type, the first ~2KB of the raw decoded stream text, the count of parsed events, and — if extraction failed — the exact reason (no matching key found / no </</ pair found / JSON parse error on a given chunk).
Gate an optional ?debug=1 query param (server-side check only, never shipped to production client bundle logic) that, when present, includes a short non-sensitive debugReason string in the JSON error response (e.g. "no injectdata.result key in any parsed event") so it can be surfaced in a dev console during setup, without ever including the endpoint URL, API key, or raw upstream body in that string.
Once the real stream framing is confirmed against a live response, hard-code the correct parser for that exact framing rather than keeping both SSE and NDJSON guesses — remove the redundant branch so production behavior is deterministic, not a fallback chain.
Application shell

A slim, professional top bar above the dashboard, max 56px tall, visually neutral so it never competes with the dashboard's own design:

Left: "Position2" wordmark, a subtle divider, then "Full-Funnel Dashboard".
Right: a "Sync Now" button (icon + label). Clicking it triggers a fresh workflow run via the refresh route and updates the displayed dashboard in place when it completes. It is fully keyboard-operable with an accessible label, disables itself while a sync is in progress, and shows a small inline "Syncing…" pill next to it during that time.
Sticky to the top, dashboard scrolls beneath it, subtle bottom border, no heavy shadow.
Responsive: on narrow viewports collapse to the wordmark plus the Sync Now button, and let the dashboard scroll horizontally rather than squashing it. The embedded charts must remain legible on tablet and phone.

Directly below the top bar, in a slim secondary strip, show:

"Last synced: <DD Mon YYYY, hh:mm AM/PM> IST" — always rendered in Asia/Kolkata time regardless of the viewer's own timezone, since this is an internal freshness indicator for the client. Update it the moment a sync (initial load or manual) successfully completes. Since there is no persistence, this timestamp reflects the current server session only and is expected to reset on a hard page reload — that's acceptable per the no-database constraint.
States — all four designed, none a bare string
Loading (first load, no dashboard yet) — centered branded state: small Position2 wordmark, indeterminate progress indicator, headline "Building your dashboard", subtext "Pulling live data — this usually takes about a minute", plus a slow elapsed-seconds counter so the wait feels tracked. Fade content in with no layout shift.
Syncing (Sync Now clicked, dashboard already present) — keep the current dashboard fully visible and interactive; show only the small inline "Syncing…" pill next to the Sync Now button, with the button disabled. Never blank out data the user is already reading. On success, swap in the new HTML, re-run the script-execution pass, and update the "Last synced" timestamp. On failure, leave the existing dashboard untouched and surface a small non-blocking inline error near the Sync Now button (not the full error card) — the client should never lose a working dashboard because a resync failed.
Error (initial load fails) — centered card: neutral icon, headline "We couldn't load the dashboard right now", one plain-English sentence distinguishing network/timeout, authentication, and upstream-failure cases, a primary "Try again" button, and a muted line with the attempt timestamp (in IST). No status codes, URLs, stack traces, or internal names in client-visible text.
Empty or malformed — if the call succeeds but yields no usable HTML, show the error card reading "The dashboard returned no data" with the retry button.
Routes
app/page.tsx — server component, triggers the initial workflow run (no caching — this must always be a live run), hands the resulting HTML and initial "last synced" timestamp to the client renderer.
app/api/sync/route.ts — POST, re-calls the workflow (same streaming logic as above) and returns { html, fetchedAt }, where fetchedAt is an ISO timestamp the client formats into IST. Allow only one in-flight request at a time per instance and reject concurrent calls with a friendly message, so impatient clicking of "Sync Now" cannot fan out expensive upstream runs.
app/loading.tsx — the branded loading state above.
app/error.tsx and app/not-found.tsx — styled to match the error card, never Next.js defaults.
Production polish
Metadata: title "Position2 Full-Funnel Dashboard", a real description, robots: noindex, nofollow because this is client-confidential, and a favicon.
Accessibility: semantic landmarks around the shell, aria-live="polite" on state changes (loading → loaded, syncing → synced, sync errors), visible focus rings, Sync Now button fully keyboard-operable, WCAG AA contrast on all shell text, prefers-reduced-motion respected.
Zero hydration warnings, zero console errors or warnings in normal operation, TypeScript strict with no any in app code, no unused dependencies, npm run build passing clean.
Correct viewport meta, no 100vh jump on mobile Safari, no horizontal overflow caused by the shell itself.
