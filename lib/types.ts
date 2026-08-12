export type FunnelErrorKind = 'network' | 'auth' | 'upstream' | 'empty';

export type FunnelRunResult =
  | { ok: true; html: string; fetchedAt: string }
  | { ok: false; kind: FunnelErrorKind; message: string; attemptedAt: string; debugReason?: string };

export interface FunnelClientError {
  kind: FunnelErrorKind;
  message: string;
  attemptedAt: string;
}

export interface SyncApiResponse {
  ok: boolean;
  html?: string;
  fetchedAt?: string;
  kind?: FunnelErrorKind | 'busy';
  message?: string;
  debugReason?: string;
}
