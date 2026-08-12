import type { FunnelErrorKind, FunnelRunResult } from '@/lib/types';

const TIMEOUT_MS = 150000;
const RETRY_BACKOFF_MS = 3000;
const MAX_DEPTH = 8;

const FRIENDLY_MESSAGES: Record<FunnelErrorKind, string> = {
  network:
    "We couldn't reach the data service, or the request took too long. Please check your connection and try again.",
  auth: 'We were unable to authenticate with the data service. Please contact your Position2 team to restore access.',
  upstream: 'The data service ran into a problem while building your dashboard. Please try again in a few minutes.',
  empty: 'The run completed but did not include any dashboard content. Try syncing again in a moment.',
};

type Attempt =
  | { status: 'success'; html: string }
  | { status: 'failure'; kind: FunnelErrorKind; retryable: boolean };

function findInjectResult(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if ('injectdata.result' in record && record['injectdata.result'] !== undefined) {
    return record['injectdata.result'];
  }
  const inject = record.injectdata;
  if (inject !== null && typeof inject === 'object') {
    const nested = (inject as Record<string, unknown>).result;
    if (nested !== undefined) {
      return nested;
    }
  }
  for (const key of Object.keys(record)) {
    const found = findInjectResult(record[key], depth + 1);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

function deepSearchHtml(value: unknown, depth = 0): string | null {
  if (depth > MAX_DEPTH || value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const nested = deepSearchHtml(JSON.parse(trimmed), depth + 1);
        if (nested) {
          return nested;
        }
      } catch {
        /* not JSON — fall through to the plain string check */
      }
    }
    if (trimmed.includes('<') && trimmed.includes('</')) {
      return trimmed;
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = deepSearchHtml(item, depth + 1);
      if (found) {
        return found;
      }
    }
    return null;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const found = deepSearchHtml(record[key], depth + 1);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function extractHtmlFromText(text: string): string | null {
  const docStart = text.search(/<!DOCTYPE\s+html|<html[\s>]/i);
  if (docStart !== -1) {
    const endIndex = text.lastIndexOf('</html>');
    return endIndex !== -1 ? text.slice(docStart, endIndex + 7) : text.slice(docStart);
  }
  const fragmentStart = text.search(/<(?:div|main|section|body)[\s>]/i);
  if (fragmentStart !== -1) {
    const lastClose = text.lastIndexOf('>');
    if (lastClose > fragmentStart) {
      return text.slice(fragmentStart, lastClose + 1);
    }
  }
  return null;
}

function stripDocumentShell(html: string): string {
  return html
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<\/?html[^>]*>/gi, '')
    .replace(/<\/?head[^>]*>/gi, '')
    .replace(/<\/?body[^>]*>/gi, '')
    .trim();
}

async function attemptOnce(): Promise<Attempt> {
  const url = process.env.FUNNEL_WORKFLOW_URL;
  const apiKey = process.env.FUNNEL_API_KEY;
  const input = process.env.FUNNEL_WORKFLOW_INPUT;

  if (!url || !apiKey || !input) {
    console.error('[funnel] missing configuration: one or more required environment variables are unset');
    return { status: 'failure', kind: 'upstream', retryable: false };
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-API-Key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input, stream: true, selectedOutputs: ['injectdata.result'] }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error('[funnel] network error during workflow call:', error instanceof Error ? error.name : 'unknown');
    return { status: 'failure', kind: 'network', retryable: true };
  }

  if (response.status === 401 || response.status === 403) {
    console.error('[funnel] authentication failure, status', response.status);
    return { status: 'failure', kind: 'auth', retryable: false };
  }

  if (!response.ok) {
    let snippet = '';
    try {
      snippet = (await response.text()).slice(0, 300);
    } catch {
      snippet = '<unreadable body>';
    }
    console.error('[funnel] upstream failure, status', response.status, 'body:', snippet);
    return { status: 'failure', kind: 'upstream', retryable: response.status >= 500 };
  }

  let raw = '';
  const resultParts: string[] = [];
  let resultObject: unknown;

  const handleEvent = (event: unknown): void => {
    const found = findInjectResult(event);
    if (found === undefined) {
      return;
    }
    if (typeof found === 'string') {
      resultParts.push(found);
    } else {
      resultObject = found;
    }
  };

  const handleLine = (line: string): void => {
    let payload = line.trim();
    if (!payload) {
      return;
    }
    if (payload.startsWith('data:')) {
      payload = payload.slice(5).trim();
    }
    if (!payload || payload === '[DONE]') {
      return;
    }
    try {
      handleEvent(JSON.parse(payload));
    } catch {
      /* non-JSON line — the raw-text fallback below covers this */
    }
  };

  try {
    const body = response.body;
    if (body) {
      const reader = body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        const chunk = decoder.decode(value, { stream: true });
        raw += chunk;
        buffer += chunk;
        let newlineIndex = buffer.indexOf('\n');
        while (newlineIndex !== -1) {
          handleLine(buffer.slice(0, newlineIndex));
          buffer = buffer.slice(newlineIndex + 1);
          newlineIndex = buffer.indexOf('\n');
        }
      }
      const tail = buffer + decoder.decode();
      raw += decoder.decode();
      if (tail.trim()) {
        handleLine(tail);
      }
    } else {
      raw = await response.text();
      for (const line of raw.split('\n')) {
        handleLine(line);
      }
    }
  } catch (error) {
    console.error('[funnel] stream read error:', error instanceof Error ? error.name : 'unknown');
    return { status: 'failure', kind: 'network', retryable: true };
  }

  let html: string | null = null;

  if (resultParts.length > 0) {
    html = deepSearchHtml(resultParts.join(''));
  }
  if (!html && resultObject !== undefined) {
    html = deepSearchHtml(resultObject);
  }
  if (!html && raw) {
    try {
      html = deepSearchHtml(JSON.parse(raw));
    } catch {
      html = null;
    }
  }
  if (!html && raw) {
    html = extractHtmlFromText(raw);
  }

  if (!html || !html.trim()) {
    console.error('[funnel] run completed but no usable HTML was found; raw length', raw.length, 'sample:', raw.slice(0, 300));
    return { status: 'failure', kind: 'empty', retryable: false };
  }

  return { status: 'success', html: stripDocumentShell(html) };
}

export async function runFunnelWorkflow(): Promise<FunnelRunResult> {
  let attempt = await attemptOnce();
  if (attempt.status === 'failure' && attempt.retryable) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_BACKOFF_MS));
    attempt = await attemptOnce();
  }
  if (attempt.status === 'success') {
    return { ok: true, html: attempt.html, fetchedAt: new Date().toISOString() };
  }
  return {
    ok: false,
    kind: attempt.kind,
    message: FRIENDLY_MESSAGES[attempt.kind],
    attemptedAt: new Date().toISOString(),
  };
}
