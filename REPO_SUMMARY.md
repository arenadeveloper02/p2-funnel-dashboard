# Repository Summary: p2-funnel-dashboard

> Auto-maintained by Sim Development. Last updated: 2026-08-12T12:56:54.721Z.

## Overview

Position2 full-funnel marketing dashboard that fetches live dashboard HTML from the Arena workflow (injectdata.result) and renders texts, graphs, and tables in a sandboxed frame with proper formatting.

**Repository:** `p2-funnel-dashboard`  
**File count:** 30

## Features

- Fetches live dashboard data from the Arena workflow endpoint via injectdata.result
- Renders workflow-generated HTML (texts, graphs, tables) verbatim in a sandboxed iframe
- Sync Now button with in-flight guard and friendly error states
- Last-synced timestamp displayed in IST
- Arena email gate with access-denied page and cross-origin iframe support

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

- `DashboardSyncLog`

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

- **Updated at:** 2026-08-12T12:56:54.721Z
- **Request:** UI is looking perfectly fine but thedata is not rendering.
This is the curl:
curl -X POST \
  -H "X-API-Key: $SIM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input":"your data here","stream":true,"selectedOutputs":["injectdata.result"]}' \
  https://agent.thearena.ai/api/workflows/db634902-094d-4574-90bc-bda4540cdef3/execute


Use the data: injectdata.result to display the dashboard. Make sure that the dashboard is displayed in proper format which has texts, graphs and table in proper formats
