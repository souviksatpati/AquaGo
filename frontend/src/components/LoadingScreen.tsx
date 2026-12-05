// ═══════════════════════════════════════════════════════════════
//  AquaGo – Big Sea-Wave Rolling Swell & Wall Splash Loader
// ═══════════════════════════════════════════════════════════════

import { useEffect, useState } from 'react';

export default function LoadingScreen() {
  const [removed, setRemoved] = useState(() => {
    try {
      return (
        sessionStorage.getItem('aquago_sea_loaded') === 'true' ||
        window.location.search.includes('noloader')
      );
    } catch {
      return false;
    }
  });
  const [fadeOut, setFadeOut] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (removed) return;

    // Check for reduced motion preference
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      const quickTimer = setTimeout(() => {
        setFadeOut(true);
        setTimeout(() => {
          setRemoved(true);
          try {
            sessionStorage.setItem('aquago_sea_loaded', 'true');
          } catch { }
        }, 500);
      }, 1000);
      return () => clearTimeout(quickTimer);
    }

    // Smooth progress counter 0 -> 100% over ~2.4 seconds
    const startTime = performance.now();
    const duration = 2400;

    let frameId: number;
    const updateProgress = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(Math.round((elapsed / duration) * 100), 100);
      setProgress(pct);

      if (pct < 100) {
        frameId = requestAnimationFrame(updateProgress);
      } else {
        // Hold at 100% for 300ms, then trigger smooth fade-out
        setTimeout(() => {
          setFadeOut(true);
          setTimeout(() => {
            setRemoved(true);
            try {
              sessionStorage.setItem('aquago_sea_loaded', 'true');
            } catch { }
          }, 650);
        }, 300);
      }
    };

    frameId = requestAnimationFrame(updateProgress);

    // Failsafe timeout to never block app if device lags
    const failsafe = setTimeout(() => {
      setFadeOut(true);
      setTimeout(() => setRemoved(true), 600);
    }, 4000);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(failsafe);
    };
  }, [removed]);

  if (removed) return null;

  // 16 splash water droplet particles along right wall
  const droplets = Array.from({ length: 16 }, (_, i) => i);

  return (
    <div
      id="sea-loader"
      className={`${fadeOut ? 'fade-out' : ''}`}
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Loading AquaGo"
    >
      {/* Sky atmospheric glow and floating bubbles */}
      <div className="sea-loader-sky" aria-hidden="true">
        <div className="sky-glow" />
        <div className="sea-bubble sb-1" />
        <div className="sea-bubble sb-2" />
        <div className="sea-bubble sb-3" />
        <div className="sea-bubble sb-4" />
      </div>

      {/* Floating Logo Badge & Progress Card */}
      <div className="sea-loader-floating-card">
        <div className="loader-drop-icon">💧</div>
        <h1 className="loader-brand-title">AquaGo</h1>
        <p className="loader-tagline">Pure Water. Healthy Life.</p>

        {/* Slim Progress Meter */}
        <div className="loader-progress-box">
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-label-row">
            <span>Filtering Freshness</span>
            <span className="progress-number">{progress}%</span>
          </div>
        </div>
      </div>

      {/* ─── BIG SEA WAVES SWELL & SPLASH SYSTEM ─── */}
      <div
        className="sea-waves-stage"
        style={{
          transform: `translateY(${Math.max(0, 18 - (progress / 100) * 18)}px)`,
        }}
        aria-hidden="true"
      >
        {/* Layer 1: Back Deep Ocean Wave */}
        <div className="sea-wave-layer wave-deep">
          <svg viewBox="0 0 1600 320" preserveAspectRatio="none" className="swell-svg">
            <path d="M0,120 C320,40 680,200 1020,110 C1280,40 1480,180 1600,120 L1600,320 L0,320 Z" />
          </svg>
        </div>

        {/* Layer 2: Mid Swell Wave (Rolling from Left to Right Wall) */}
        <div className="sea-wave-layer wave-mid">
          <svg viewBox="0 0 1600 320" preserveAspectRatio="none" className="swell-svg">
            <path d="M0,150 C280,240 620,60 960,170 C1240,260 1440,80 1600,150 L1600,320 L0,320 Z" />
          </svg>
        </div>

        {/* Layer 3: Massive Front Swell (30-35% Screen Height) */}
        <div className="sea-wave-layer wave-front">
          <svg viewBox="0 0 1600 320" preserveAspectRatio="none" className="swell-svg">
            <path d="M0,170 C360,90 740,240 1100,130 C1340,50 1500,200 1600,170 L1600,320 L0,320 Z" />
          </svg>
        </div>

        {/* ─── RIGHT WALL CRASHING SPLASH & WATER COLUMN ─── */}
        <div className="sea-wall-splash">
          {/* Rising water column at right edge */}
          <div className="splash-column" />

          {/* 16 flying droplet particles */}
          <div className="splash-droplets-container">
            {droplets.map((idx) => (
              <span
                key={idx}
                className={`splash-drop drop-${idx + 1}`}
                style={{
                  '--i': idx,
                  '--dx': `${(idx % 4) * 8 - 18}px`,
                  '--dy': `${-40 - (idx * 6)}px`,
                  '--delay': `${(idx * 0.05).toFixed(2)}s`,
                } as React.CSSProperties}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
