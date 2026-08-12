"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

interface HtmlRendererProps {
  html: string;
}

function buildSrcDoc(html: string): string {
  // Full documents render verbatim — their own <head> styles and chart
  // scripts apply exactly as authored.
  if (/<!DOCTYPE\s+html/i.test(html) || /<html[\s>]/i.test(html)) {
    return html;
  }
  // Fragments get a minimal neutral shell so tables, text, and inline-styled
  // charts lay out on a clean canvas with no inherited resets.
  return [
    '<!DOCTYPE html><html><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<style>html,body{margin:0;padding:0;background:#ffffff;} table{border-collapse:collapse;}</style>',
    '</head><body>',
    html,
    '</body></html>',
  ].join('');
}

export default function HtmlRenderer({ html }: HtmlRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [height, setHeight] = useState<number>(900);

  const measure = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) {
      return;
    }
    let doc: Document | null = null;
    try {
      doc = iframe.contentDocument;
    } catch {
      doc = null;
    }
    if (!doc) {
      return;
    }
    const body = doc.body;
    const root = doc.documentElement;
    const next = Math.max(body ? body.scrollHeight : 0, root ? root.scrollHeight : 0);
    if (next > 0) {
      setHeight((current) => (Math.abs(current - next) > 4 ? next : current));
    }
  }, []);

  useEffect(() => {
    measure();
    // Charts and web fonts render asynchronously inside the iframe, so keep
    // re-measuring for a while after each new document loads.
    const intervalId = window.setInterval(measure, 700);
    const stopId = window.setTimeout(() => {
      window.clearInterval(intervalId);
    }, 30000);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(stopId);
      window.removeEventListener('resize', measure);
    };
  }, [measure, html]);

  return (
    <iframe
      ref={iframeRef}
      className="p2shell-embed-frame p2shell-fadein"
      title="Position2 full-funnel dashboard"
      style={{ height: `${height}px` }}
      sandbox="allow-scripts allow-same-origin allow-popups"
      srcDoc={buildSrcDoc(html)}
      onLoad={measure}
    />
  );
}
