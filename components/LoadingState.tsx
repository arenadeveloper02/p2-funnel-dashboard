"use client";

import { useEffect, useState } from 'react';

export default function LoadingState() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed((seconds) => seconds + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <main className="p2shell-loading" aria-busy="true">
      <div className="p2shell-loading-inner" aria-live="polite">
        <span className="p2shell-wordmark">
          Position<span className="p2shell-two">2</span>
        </span>
        <div className="p2shell-progress" role="progressbar" aria-label="Loading dashboard">
          <div className="p2shell-progress-bar" />
        </div>
        <h1>Building your dashboard</h1>
        <p>Pulling live data — this usually takes about a minute</p>
        <p className="p2shell-elapsed">{elapsed}s elapsed</p>
      </div>
    </main>
  );
}
