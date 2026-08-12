# Repository Summary: p2-funnel-dashboard

> Auto-maintained by Sim Development. Last updated: 2026-08-12T12:41:22.212Z.

## Overview

Position2 Full-Funnel Dashboard — triggers a workflow run server-side, extracts the pre-rendered HTML dashboard from the streamed output, and renders it verbatim inside a polished shell with a manual Sync Now control.

**Repository:** `p2-funnel-dashboard`  
**File count:** 30

## Features

- Server-side workflow execution with streamed-response parsing and injectdata.result extraction
- Verbatim HTML dashboard rendering with inline <script> re-execution after mount
- Manual Sync Now control with in-place refresh, busy lock, and inline resync errors
- Last-synced timestamp always rendered in IST (Asia/Kolkata)
- Branded loading, error, and empty states using the specified p2shell card structure
- Server-only diagnostics logging (content-type, 3000-char raw sample, extraction failure reasons) with no secret leakage
- Env-var configuration (FUNNEL_WORKFLOW_URL / FUNNEL_API_KEY / FUNNEL_WORKFLOW_INPUT) with server-side fallbacks
- Arena emailId gate with access-denied page and iframe-safe headers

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

- **Updated at:** 2026-08-12T12:41:22.212Z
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
API KEY: sk-sim-0e3DyfcuZDSdv3Ya3fYRVLlHRrNCcl7l
Hardcode the API key for now



Store as environment variables `FUNNEL_WORKFLOW_URL`, `FUNNEL_API_KEY`, and `FUNNEL_WORKFLOW_INPUT`. Read them with `process.env` on the server only. Add all three to `.env.local`, `.env.example` (key and input redacted), and the Vercel project environment variables. If any is missing at runtime, render the error state — never crash the route.

## Response handling — streaming envelope (this is the part that has been failing — read carefully)

The request is made with `"stream": true`, so the response body is a stream, not a single JSON blob. A prior build of this app returned "The dashboard returned no data" on every sync attempt, meaning the request succeeded but the HTML extraction failed. Do not repeat that — follow this exactly:

1. **Before writing any extraction logic**, make one manual test call to the endpoint above (via curl or a throwaway script) and inspect the raw response body byte-for-byte. Determine, concretely:
   - Is it SSE (`data: {...}\n\n`) or NDJSON (one JSON object per line) or a single JSON object at the very end?
   - Is `injectdata.result` a top-level key, or nested under something like `{ outputs: { "injectdata.result": ... } }`?
   - Is the value delivered as one complete string in a single terminal event, or streamed as incremental deltas that must be concatenated?
   Write the parser to match what you actually observed — do not guess or write speculative dual-format handling as the primary path.
2. Consume the response body via its `ReadableStream` reader, decoding chunks with `TextDecoder`.
3. **Mandatory raw-response logging (keep this in the shipped code, not just during setup)**: in both `app/api/sync/route.ts` and the initial server fetch in `app/page.tsx`, log server-side (never client-visible): response `Content-Type`, the first 3000 characters of the raw decoded stream text, and — whenever extraction fails — the specific reason (`"no injectdata.result key found"`, `"value found but contained no < and </ pair"`, `"JSON.parse failed on event N"`, etc.). This is what makes future failures debuggable in minutes instead of guesswork. Never include the API key, workflow URL, or workflow ID in these logs.
4. Once you have the `injectdata.result` value, if it is not already a raw HTML string, deep-search one level of nesting (e.g. `{ html: "..." }`) for the first string containing both `<` and `</`.
5. Timeout: `AbortSignal.timeout(150000)`. Streamed workflow runs are genuinely slow — treat 60–120 seconds as normal, not an error.
6. Retry once on network error or 5xx with a 3-second backoff. Never retry on 401 or 403; surface those as an authentication failure.
7. On any failure, log status and a truncated body server-side. Never leak the API key, the endpoint URL, the workflow ID, or a stack trace to the client.

## Rendering the dashboard — non-negotiable

- Render the extracted markup verbatim via `dangerouslySetInnerHTML`. Do not sanitize, reformat, restyle, re-theme, minify, or inject your own typography, colors, spacing, or containers into it.
- It is a full document with inline `<style>`, inline `<script>`, and inline SVG charts. Preserve all of it. Strip only the outer `<html>`/`<head>`/`<body>` wrapper tags if present, keeping everything inside them.
- Inline scripts set via `innerHTML` do not execute. After mount, in a client component, walk the injected subtree and for each `<script>` create a fresh `document.createElement('script')`, copy its `textContent` (and `src` if present), append it to `document.body`, then remove the original. Run exactly once per HTML payload, guarded against React strict-mode double invocation, and re-run cleanly each time a new sync replaces the HTML.
- Do not import Tailwind preflight, a CSS reset, or any global stylesheet that could cascade into the embedded markup. Scope every style you write to your own shell elements only, using the exact `.p2shell-` classes below.
- Full-bleed: `html, body { margin: 0; height: 100%; }`, no max-width clamp on the dashboard, no double scrollbars.

## Visual design — use this CSS and markup structure verbatim

The last two builds came out visually flat, misaligned, and with no real button styling. To eliminate ambiguity, this is the literal CSS to use for the shell. Do not substitute your own spacing, colors, or component structure — paste this in and build the shell markup to match these classes exactly.

```css
.p2shell {
  --p2-bg: #ffffff;
  --p2-surface: #f8f9fb;
  --p2-border: #e4e7ec;
  --p2-text-primary: #101828;
  --p2-text-secondary: #667085;
  --p2-accent: #2563eb;
  --p2-accent-hover: #1d4ed8;
  --p2-error: #dc2626;
  font-family: -apple-system, "Segoe UI", Inter, sans-serif;
  color: var(--p2-text-primary);
}

.p2shell-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 20px;
  border-bottom: 1px solid var(--p2-border);
  background: var(--p2-bg);
  position: sticky;
  top: 0;
  z-index: 10;
}

.p2shell-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.p2shell-brand-word { font-size: 15px; font-weight: 600; }
.p2shell-brand-divider { width: 1px; height: 16px; background: var(--p2-border); }
.p2shell-brand-sub { font-size: 14px; font-weight: 400; color: var(--p2-text-secondary); }

.p2shell-syncstrip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 20px;
  background: var(--p2-surface);
  border-bottom: 1px solid var(--p2-border);
  font-size: 13px;
  color: var(--p2-text-secondary);
}

.p2shell-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--p2-border);
  background: var(--p2-bg);
  font-size: 14px;
  font-weight: 500;
  color: var(--p2-text-primary);
  cursor: pointer;
  transition: background 0.15s ease;
}
.p2shell-btn:hover { background: var(--p2-surface); }
.p2shell-btn:focus-visible { outline: 2px solid var(--p2-accent); outline-offset: 2px; }
.p2shell-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.p2shell-pill {
  font-size: 12px;
  color: var(--p2-accent);
  background: #eff4ff;
  padding: 4px 10px;
  border-radius: 999px;
  margin-right: 8px;
}

.p2shell-icon-spin { animation: p2shell-spin 1s linear infinite; }
@keyframes p2shell-spin { to { transform: rotate(360deg); } }

.p2shell-statewrap {
  min-height: calc(100vh - 92px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.p2shell-card {
  max-width: 420px;
  width: 100%;
  padding: 32px;
  border-radius: 12px;
  border: 1px solid var(--p2-border);
  box-shadow: 0 1px 3px rgba(16,24,40,0.06), 0 1px 2px rgba(16,24,40,0.04);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.p2shell-card-icon { color: var(--p2-error); }
.p2shell-card-headline { font-size: 16px; font-weight: 600; margin: 0; }
.p2shell-card-body { font-size: 14px; color: var(--p2-text-secondary); margin: 0; line-height: 1.5; }
.p2shell-card-meta { font-size: 12px; color: var(--p2-text-secondary); margin-top: 4px; }

@media (prefers-reduced-motion: reduce) {
  .p2shell-icon-spin { animation: none; }
}

@media (max-width: 640px) {
  .p2shell-brand-sub { display: none; }
  .p2shell-brand-divider { display: none; }
}
```

Markup structure to match:

```
<header class="p2shell-topbar">
  <div class="p2shell-brand">
    <span class="p2shell-brand-word">Position2</span>
    <span class="p2shell-brand-divider"></span>
    <span class="p2shell-brand-sub">Full-Funnel Dashboard</span>
  </div>
  <button class="p2shell-btn" ...>[RefreshCw icon] Sync Now</button>
</header>
<div class="p2shell-syncstrip">
  <span>Last synced: 12 Aug 2026, 06:01 PM IST</span>
  <!-- syncing pill appears here, next to nothing else, when active -->
</div>
```

Error/loading card markup:

```
<div class="p2shell-statewrap">
  <div class="p2shell-card">
    [AlertCircle icon, 32px, class="p2shell-card-icon"]
    <p class="p2shell-card-headline">We couldn't load the dashboard right now</p>
    <p class="p2shell-card-body">...one plain-English sentence...</p>
    <button class="p2shell-btn">Try again</button>
    <p class="p2shell-card-meta">Last attempt: 12 Aug 2026, 06:01 PM IST</p>
  </div>
</div>
```

Use `lucide-react` for all icons (`RefreshCw`, `AlertCircle`, `Loader2`) at 16px inside buttons / 32px in cards. `RefreshCw` gets the `.p2shell-icon-spin` class while syncing. No emoji, no default browser icons.

## Application shell — behavior

- **Sync Now button** (top-right, using `.p2shell-btn`): clicking it triggers a fresh workflow run via `/api/sync` and updates the displayed dashboard in place when it completes. Fully keyboard-operable with an accessible label, disables itself while a sync is in progress, and shows the `.p2shell-pill` "Syncing…" indicator in the sync strip during that time.
- Top bar sticky, dashboard scrolls beneath it.
- Responsive: below 640px, `.p2shell-brand-sub` and the divider hide via the media query above — wordmark and Sync Now button remain. Let the dashboard scroll horizontally rather than squashing it.
- Sync strip (`.p2shell-syncstrip`) always shows **"Last synced: `<DD Mon YYYY, hh:mm AM/PM>` IST"**, rendered in Asia/Kolkata time regardless of the viewer's own timezone. Updates the moment a sync (initial load or manual) successfully completes. No persistence — resets on hard reload, which is expected.

## States — all four use the card/statewrap structure above, none a bare string

1. **Loading** (first load, no dashboard yet) — `.p2shell-statewrap` + `.p2shell-card`, small Position2 wordmark, `Loader2` spinner using `.p2shell-icon-spin`, headline "Building your dashboard", subtext "Pulling live data — this usually takes about a minute", elapsed-seconds counter below in `.p2shell-card-meta` style. Fade in, no layout shift.
2. **Syncing** (Sync Now clicked, dashboard already present) — dashboard stays fully visible and interactive; only the `.p2shell-pill` "Syncing…" appears in the sync strip, button disabled. On success, swap in new HTML, re-run script execution, update the synced timestamp. On failure, leave the dashboard untouched and show a small inline error text in the sync strip (not the full card) — never lose a working dashboard because a resync failed.
3. **Error** (initial load fails) — `.p2shell-card` per the markup above, one plain-English sentence distinguishing network/timeout, authentication, and upstream-failure cases. No status codes, URLs, stack traces, or internal names in client-visible text.
4. **Empty or malformed** — same card, headline "The dashboard returned no data", body explains the run completed but returned no usable content, "Try again" button.

## Routes

- `app/page.tsx` — server component, triggers the initial workflow run (no caching — always a live run), hands the resulting HTML and initial synced timestamp to the client renderer.
- `app/api/sync/route.ts` — `POST`, re-calls the workflow (same streaming + logging logic as above) and returns `{ html, fetchedAt }`, `fetchedAt` as an ISO timestamp the client formats into IST. Allow only one in-flight request at a time per instance; reject concurrent calls with a friendly message.
- `app/loading.tsx` — the branded loading state above.
- `app/error.tsx` and `app/not-found.tsx` — styled to match the error card, never Next.js defaults.

## Production polish

- Metadata: title "Position2 Full-Funnel Dashboard", a real description, `robots: noindex, nofollow`, favicon.
- Accessibility: semantic landmarks, `aria-live="polite"` on state changes, visible focus rings (`.p2shell-btn:focus-visible`), Sync Now fully keyboard-operable, WCAG AA contrast on all shell text, `prefers-reduced-motion` respected (see media query above).
- Zero hydration warnings, zero console errors/warnings in normal operation, TypeScript strict with no `any` in app code, no unused dependencies, `npm run build` passing clean.
- Correct viewport meta, no 100vh jump on mobile Safari, no horizontal overflow caused by the shell itself.

## Constraints

- No database — no persistence. "Last synced" lives in memory/client state only.
- No authentication beyond the standard Arena `emailId` gate.
- No analytics, no third-party scripts, no telemetry.
- One page, one initial-load route, one sync route, no extra nav, no invented shell components beyond what's specified above.

---
