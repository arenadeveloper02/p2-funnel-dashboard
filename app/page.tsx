import DashboardClient from '@/components/DashboardClient';
import { runFunnelWorkflow } from '@/lib/funnel';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export default async function HomePage() {
  const result = await runFunnelWorkflow();

  if (result.ok) {
    return <DashboardClient initialHtml={result.html} initialFetchedAt={result.fetchedAt} initialError={null} />;
  }

  return (
    <DashboardClient
      initialHtml={null}
      initialFetchedAt={null}
      initialError={{ kind: result.kind, message: result.message, attemptedAt: result.attemptedAt }}
    />
  );
}
