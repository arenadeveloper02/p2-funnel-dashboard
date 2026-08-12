import type { FunnelErrorKind, FunnelRunResult } from '@/lib/types';

// Server-only module — never imported by client code. The endpoint, key, and
// input are read from env vars with hardcoded fallbacks per current setup
// request. None of these values may appear in client-visible output or logs.
const WORKFLOW_URL =
  process.env.FUNNEL_WORKFLOW_URL?.trim() ||
  'https://agent.thearena.ai/api/workflows/db634902-094d-4574-90bc-bda4540cdef3/execute';
const WORKFLOW_API_KEY = process.env.FUNNEL_API_KEY?.trim() || 'sk-sim-0e3DyfcuZDSdv3Ya3fYRVLlHRrNCcl7l';
const WORKFLOW_INPUT = process.env.FUNNEL_WORKFLOW_INPUT?.trim() || 'your data here';

const TIMEOUT_MS = 150000;
const RETRY_BACKOFF_MS = 3000;
const MAX_DEPTH = 10;
const MAX_EVENTS = 5000;
const RAW_SAMPLE_BYTES = 3000;

const FRIENDLY_MESSAGES: Record<FunnelErrorKind, string> = {
  network:
    "We couldn't reach the data service, or the request took too long. Please check your connection and try again.",
  auth: 'We were unable to authenticate with the data service. Please contact your Position2 team to restore access.',
  upstream: 'The data service ran into a problem while building your dashboard. Please try again in a few minutes.',
  empty: 'The run completed but did not include any dashboard content. Try syncing again in a moment.',
};

type Attempt =
  | { status: 'success'; html: string }
  | { status: 'failure'; kind: FunnelErrorKind; retryable: boolean; debugReason: string };

function findInjectResult(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') {
    return undefined;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findInjectResult(item, depth + 1);
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if ('injectdata.result' in record && record['injectdata.result'] !== undefined) {
    return record['injectdata.result'];
  }
  const inject = record.injectdata;
  if (inject !== null && inject !== undefined && typeof inject === 'object') {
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

function collectChunks(value: unknown, sink: string[], depth = 0): void {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectChunks(item, sink, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  const chunk = record.chunk;
  if (typeof chunk === 'string' && chunk.length > 0) {
    sink.push(chunk);
  }
  for (const key of Object.keys(record)) {
    if (key === 'chunk') {
      continue;
    }
    collectChunks(record[key], sink, depth + 1);
  }
}

function decodeJsonEscapes(text: string): string {
  if (!text.includes('\\"') && !text.includes('\\n') && !text.includes('\\u')) {
    return text;
  }
  return text
    .replace(/\\u([0-9a-fA-F]{4})/g, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\//g, '/')
    .replace(/\\\\/g, '\\');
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
  const fragmentStart = text.search(/<(?:div|main|section|body|table|article)[\s>]/i);
  if (fragmentStart !== -1) {
    const lastClose = text.lastIndexOf('>');
    if (lastClose > fragmentStart) {
      return text.slice(fragmentStart, lastClose + 1);
    }
  }
  return null;
}

async function attemptOnce(): Promise<Attempt> {
  let response: Response;
  try {
    response = await fetch(WORKFLOW_URL, {
      method: 'POST',
      headers: {
        'X-API-Key': WORKFLOW_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input: WORKFLOW_INPUT, stream: true, selectedOutputs: ['injectdata.result'] }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error('[funnel] network error during workflow call:', error instanceof Error ? error.name : 'unknown');
    return {
      status: 'failure',
      kind: 'network',
      retryable: true,
      debugReason: 'network error or timeout before a response was received',
    };
  }

  const contentType = response.headers.get('content-type') ?? '<none>';

  if (response.status === 401 || response.status === 403) {
    console.error('[funnel] authentication failure, status', response.status, 'content-type:', contentType);
    return {
      status: 'failure',
      kind: 'auth',
      retryable: false,
      debugReason: `authentication rejected with status ${response.status}`,
    };
  }

  if (!response.ok) {
    let snippet = '';
    try {
      snippet = (await response.text()).slice(0, 300);
    } catch {
      snippet = '<unreadable body>';
    }
    console.error('[funnel] upstream failure, status', response.status, 'content-type:', contentType, 'body:', snippet);
    return {
      status: 'failure',
      kind: 'upstream',
      retryable: response.status >= 500,
      debugReason: `upstream returned non-OK status ${response.status}`,
    };
  }

  let raw = '';
  const resultParts: string[] = [];
  const chunkParts: string[] = [];
  const events: unknown[] = [];
  let resultObject: unknown;
  let parsedEventCount = 0;
  let jsonParseFailures = 0;

  const handleEvent = (event: unknown): void => {
    parsedEventCount += 1;
    if (events.length < MAX_EVENTS) {
      events.push(event);
    }
    collectChunks(event, chunkParts);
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
    if (payload.startsWith('event:')) {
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
      jsonParseFailures += 1;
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
    return {
      status: 'failure',
      kind: 'network',
      retryable: true,
      debugReason: 'stream read error while consuming the response body',
    };
  }

  // Server-only diagnostics — never sent to the client, never includes the
  // API key, endpoint URL, or workflow id.
  console.log(
    '[funnel] diagnostics — content-type:',
    contentType,
    '| raw length:',
    raw.length,
    '| parsed events:',
    parsedEventCount,
    '| json parse failures:',
    jsonParseFailures,
    '| result parts:',
    resultParts.length,
    '| chunk parts:',
    chunkParts.length
  );
  console.log('[funnel] raw stream sample (first 3000 chars):', raw.slice(0, RAW_SAMPLE_BYTES));

  let html: string | null = null;

  // 1. Explicit injectdata.result strings (possibly streamed in parts).
  if (resultParts.length > 0) {
    const joined = resultParts.join('');
    html = deepSearchHtml(joined);
    if (!html) {
      html = extractHtmlFromText(decodeJsonEscapes(joined));
    }
  }
  // 2. injectdata.result delivered as a nested object.
  if (!html && resultObject !== undefined) {
    html = deepSearchHtml(resultObject);
  }
  // 3. Streamed `chunk` fields — the common SSE shape for selectedOutputs.
  if (!html && chunkParts.length > 0) {
    const joined = chunkParts.join('');
    html = deepSearchHtml(joined);
    if (!html) {
      html = extractHtmlFromText(decodeJsonEscapes(joined));
    }
  }
  // 4. Any HTML anywhere in the parsed events (e.g. a final event with `output`).
  if (!html && events.length > 0) {
    html = deepSearchHtml(events);
  }
  // 5. Whole raw body as one JSON document.
  if (!html && raw) {
    try {
      html = deepSearchHtml(JSON.parse(raw));
    } catch {
      html = null;
    }
  }
  // 6. Raw-text fallback with JSON escape decoding so quotes/newlines render correctly.
  if (!html && raw) {
    html = extractHtmlFromText(decodeJsonEscapes(raw));
  }

  if (!html || !html.trim()) {
    const foundResultKey = resultParts.length > 0 || resultObject !== undefined;
    const debugReason = foundResultKey
      ? 'injectdata.result was found but contained no HTML markup (no < and </ pair) in the value or raw text'
      : chunkParts.length > 0
        ? 'streamed chunks were received but no HTML markup could be extracted from them'
        : parsedEventCount > 0
          ? 'no injectdata.result key or chunk field in any parsed event, and no HTML found in raw text fallback'
          : 'no JSON events could be parsed from the stream, and no HTML found in raw text fallback';
    console.error('[funnel] extraction failed:', debugReason, '| raw length', raw.length, '| sample:', raw.slice(0, 300));
    return { status: 'failure', kind: 'empty', retryable: false, debugReason };
  }

  // Keep the full document (including <head> styles and chart scripts) — the
  // client renders it inside a sandboxed iframe so its own CSS/JS applies
  // verbatim and charts/tables lay out exactly as authored.
  return { status: 'success', html: html.trim() };
}

export async function runFunnelWorkflow(): Promise<FunnelRunResult> {
  if (!WORKFLOW_URL || !WORKFLOW_API_KEY || !WORKFLOW_INPUT) {
    console.error('[funnel] configuration missing — one of the workflow env values resolved empty');
    return {
      ok: false,
      kind: 'upstream',
      message: FRIENDLY_MESSAGES.upstream,
      attemptedAt: new Date().toISOString(),
      debugReason: 'workflow configuration missing at runtime',
    };
  }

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
    debugReason: attempt.debugReason,
  };
}
