"use client";

import { useEffect, useRef, useState } from 'react';

interface HtmlRendererProps {
  html: string;
}

export default function HtmlRenderer({ html }: HtmlRendererProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const executedForRef = useRef<string | null>(null);
  const appendedRef = useRef<HTMLScriptElement[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }
    if (executedForRef.current === html) {
      return;
    }
    executedForRef.current = html;

    for (const previous of appendedRef.current) {
      previous.remove();
    }
    appendedRef.current = [];

    const originals = Array.from(container.querySelectorAll('script'));
    for (const original of originals) {
      const script = document.createElement('script');
      for (const attribute of Array.from(original.attributes)) {
        script.setAttribute(attribute.name, attribute.value);
      }
      if (original.src) {
        script.src = original.src;
      }
      script.textContent = original.textContent;
      original.remove();
      document.body.appendChild(script);
      appendedRef.current.push(script);
    }
  }, [html, mounted]);

  if (!mounted) {
    return <div className="p2shell-embed" aria-busy="true" />;
  }

  return <div ref={containerRef} className="p2shell-embed" dangerouslySetInnerHTML={{ __html: html }} />;
}
