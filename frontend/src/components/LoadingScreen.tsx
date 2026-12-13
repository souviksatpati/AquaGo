// ═══════════════════════════════════════════════════════════════
//  AquaGo – Big Sea-Wave Rolling Swell & Wall Splash Loader
// ═══════════════════════════════════════════════════════════════

import { useEffect, useState } from 'react';
import OceanWaves from './OceanWaves';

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
      <OceanWaves variant="loader" />
    </div>
  );
}
