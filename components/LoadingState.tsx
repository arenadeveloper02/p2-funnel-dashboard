"use client";

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingState() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed((seconds) => seconds + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <main className="p2shell p2shell-root p2shell-fadein" aria-busy="true">
      <div className="p2shell-statewrap">
        <div className="p2shell-card" aria-live="polite">
          <span className="p2shell-brand-word">Position2</span>
          <Loader2 size={32} className="p2shell-icon-spin p2shell-card-loader" strokeWidth={1.8} aria-hidden="true" />
          <p className="p2shell-card-headline">Building your dashboard</p>
          <p className="p2shell-card-body">Pulling live data — this usually takes about a minute</p>
          <p className="p2shell-card-meta">{elapsed}s elapsed</p>
        </div>
      </div>
    </main>
  );
}
