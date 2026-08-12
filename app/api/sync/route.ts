import { NextResponse } from 'next/server';
import { runFunnelWorkflow } from '@/lib/funnel';
import type { SyncApiResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

let syncInFlight = false;

export async function POST(): Promise<NextResponse<SyncApiResponse>> {
  if (syncInFlight) {
    return NextResponse.json(
      {
        ok: false,
        kind: 'busy' as const,
        message: 'A sync is already in progress. Hang tight — fresh data is on its way.',
      },
      { status: 409 }
    );
  }

  syncInFlight = true;
  try {
    const result = await runFunnelWorkflow();
    if (result.ok) {
      return NextResponse.json({ ok: true, html: result.html, fetchedAt: result.fetchedAt });
    }
    return NextResponse.json({ ok: false, kind: result.kind, message: result.message }, { status: 502 });
  } finally {
    syncInFlight = false;
  }
}
