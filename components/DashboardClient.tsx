"use client";

import { useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import HtmlRenderer from '@/components/HtmlRenderer';
import { formatIst } from '@/lib/format';
import type { FunnelClientError, FunnelErrorKind, SyncApiResponse } from '@/lib/types';

interface DashboardClientProps {
  initialHtml: string | null;
  initialFetchedAt: string | null;
  initialError: FunnelClientError | null;
}

function toErrorKind(kind: SyncApiResponse['kind']): FunnelErrorKind {
  if (kind === 'auth' || kind === 'network' || kind === 'empty' || kind === 'upstream') {
    return kind;
  }
  return 'upstream';
}

export default function DashboardClient({ initialHtml, initialFetchedAt, initialError }: DashboardClientProps) {
  const [html, setHtml] = useState<string | null>(initialHtml);
  const [fetchedAt, setFetchedAt] = useState<string | null>(initialFetchedAt);
  const [loadError, setLoadError] = useState<FunnelClientError | null>(initialError);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncingRef = useRef(false);

  async function handleSync(): Promise<void> {
    if (syncingRef.current) {
      return;
    }
    syncingRef.current = true;
    setSyncing(true);
    setSyncError(null);
    const hadDashboard = html !== null;
    try {
      const response = await fetch('/api/sync', { method: 'POST' });
      const data = (await response.json()) as SyncApiResponse;
      if (data.ok && typeof data.html === 'string' && typeof data.fetchedAt === 'string') {
        setHtml(data.html);
        setFetchedAt(data.fetchedAt);
        setLoadError(null);
      } else {
        const message = data.message ?? 'The data service ran into a problem while refreshing your dashboard.';
        if (hadDashboard) {
          setSyncError(message);
        } else {
          setLoadError({ kind: toErrorKind(data.kind), message, attemptedAt: new Date().toISOString() });
        }
      }
    } catch {
      const message = "We couldn't reach the data service. Please check your connection and try again.";
      if (hadDashboard) {
        setSyncError(message);
      } else {
        setLoadError({ kind: 'network', message, attemptedAt: new Date().toISOString() });
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  return (
    <div className="p2shell p2shell-root">
      <header className="p2shell-topbar">
        <div className="p2shell-brand">
          <span className="p2shell-brand-word">Position2</span>
          <span className="p2shell-brand-divider" aria-hidden="true" />
          <span className="p2shell-brand-sub">Full-Funnel Dashboard</span>
        </div>
        <button
          type="button"
          className="p2shell-btn"
          onClick={() => {
            void handleSync();
          }}
          disabled={syncing}
          aria-label="Sync now: pull fresh dashboard data"
        >
          <RefreshCw size={16} className={syncing ? 'p2shell-icon-spin' : undefined} aria-hidden="true" />
          <span>Sync Now</span>
        </button>
      </header>
      <div className="p2shell-syncstrip">
        <span aria-live="polite">
          {fetchedAt
            ? `Last synced: ${formatIst(fetchedAt)} IST`
            : 'Not synced yet — waiting for the first successful run'}
        </span>
        <span className="p2shell-syncstrip-status">
          {syncing ? (
            <span className="p2shell-pill" role="status">
              Syncing…
            </span>
          ) : null}
          {!syncing && syncError ? (
            <span className="p2shell-inline-error" role="alert" title={syncError}>
              {syncError}
            </span>
          ) : null}
        </span>
      </div>
      <main className="p2shell-main">
        {html !== null ? (
          <HtmlRenderer html={html} />
        ) : (
          <div className="p2shell-statewrap">
            <div className="p2shell-card" role="alert">
              <AlertCircle size={32} className="p2shell-card-icon" strokeWidth={1.8} aria-hidden="true" />
              <p className="p2shell-card-headline">
                {loadError?.kind === 'empty'
                  ? 'The dashboard returned no data'
                  : "We couldn't load the dashboard right now"}
              </p>
              <p className="p2shell-card-body">
                {loadError?.message ?? 'Something unexpected happened while preparing your dashboard.'}
              </p>
              <button
                type="button"
                className="p2shell-btn"
                onClick={() => {
                  void handleSync();
                }}
                disabled={syncing}
              >
                {syncing ? 'Retrying…' : 'Try again'}
              </button>
              {loadError ? (
                <p className="p2shell-card-meta">Last attempt: {formatIst(loadError.attemptedAt)} IST</p>
              ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
