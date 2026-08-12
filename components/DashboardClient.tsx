"use client";

import { useRef, useState } from 'react';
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
    <div className="p2shell-root">
      <header className="p2shell-header">
        <div className="p2shell-brand">
          <span className="p2shell-wordmark">
            Position<span className="p2shell-two">2</span>
          </span>
          <span className="p2shell-divider" aria-hidden="true" />
          <span className="p2shell-title">Full-Funnel Dashboard</span>
        </div>
        <div className="p2shell-actions">
          {syncing ? (
            <span className="p2shell-pill" role="status">
              <span className="p2shell-pill-dot" aria-hidden="true" />
              Syncing…
            </span>
          ) : null}
          {!syncing && syncError ? (
            <span className="p2shell-inline-error" role="alert">
              {syncError}
            </span>
          ) : null}
          <button
            type="button"
            className="p2shell-sync-btn"
            onClick={() => {
              void handleSync();
            }}
            disabled={syncing}
            aria-label="Sync now: pull fresh dashboard data"
          >
            <svg
              className={syncing ? 'p2shell-spin' : undefined}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            <span>Sync Now</span>
          </button>
        </div>
      </header>
      <div className="p2shell-substrip" aria-live="polite">
        {fetchedAt
          ? `Last synced: ${formatIst(fetchedAt)} IST`
          : 'Not synced yet — waiting for the first successful run'}
      </div>
      <main className="p2shell-main">
        {html !== null ? (
          <HtmlRenderer html={html} />
        ) : (
          <div className="p2shell-center">
            <div className="p2shell-card" role="alert">
              <div className="p2shell-card-icon" aria-hidden="true">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </svg>
              </div>
              <h1>
                {loadError?.kind === 'empty'
                  ? 'The dashboard returned no data'
                  : "We couldn't load the dashboard right now"}
              </h1>
              <p>{loadError?.message ?? 'Something unexpected happened while preparing your dashboard.'}</p>
              <button
                type="button"
                className="p2shell-sync-btn"
                onClick={() => {
                  void handleSync();
                }}
                disabled={syncing}
              >
                {syncing ? 'Retrying…' : 'Try again'}
              </button>
              {loadError ? (
                <p className="p2shell-muted">Last attempt: {formatIst(loadError.attemptedAt)} IST</p>
              ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
