import { useEffect, useRef, useState } from 'react';

export type OceanWavesVariant = 'hero' | 'section' | 'auth' | 'loader';

interface OceanWavesProps {
  variant?: OceanWavesVariant;
  flip?: boolean;
  className?: string;
}

export default function OceanWaves({
  variant = 'hero',
  flip = false,
  className = '',
}: OceanWavesProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.01 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const paused = !inView || !tabVisible;

  return (
    <div
      ref={rootRef}
      className={[
        'ocean-waves-root',
        `ocean-waves-root--${variant}`,
        flip ? 'is-flipped' : '',
        paused ? 'is-paused' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-hidden="true"
    >
      {/* Layer 1: Deep Ocean Swell */}
      <div className="ocean-wave-track ocean-wave-track--deep">
        <svg viewBox="0 0 2880 240" preserveAspectRatio="none">
          <path
            fill="var(--wave-deep)"
            d="M0,110 C220,30 480,170 720,95 C960,20 1220,165 1440,110 C1660,30 1920,170 2160,95 C2400,20 2660,165 2880,110 L2880,240 L0,240 Z"
          />
        </svg>
      </div>

      {/* Layer 2: Mid Ocean Swell */}
      <div className="ocean-wave-track ocean-wave-track--mid">
        <svg viewBox="0 0 2880 240" preserveAspectRatio="none">
          <path
            fill="var(--wave-mid)"
            d="M0,135 C240,195 490,45 720,130 C950,205 1200,55 1440,135 C1680,195 1930,45 2160,130 C2390,205 2640,55 2880,135 L2880,240 L0,240 Z"
          />
        </svg>
      </div>

      {/* Layer 3: Bright Crest + Foam Highlight */}
      <div className="ocean-wave-track ocean-wave-track--crest">
        <svg viewBox="0 0 2880 240" preserveAspectRatio="none">
          <path
            fill="var(--wave-crest)"
            d="M0,152 C260,82 520,205 760,138 C1000,72 1240,195 1440,152 C1700,82 1960,205 2200,138 C2440,72 2680,195 2880,152 L2880,240 L0,240 Z"
          />
          <path
            fill="none"
            stroke="var(--wave-foam)"
            strokeWidth="3.5"
            d="M0,152 C260,82 520,205 760,138 C1000,72 1240,195 1440,152 C1700,82 1960,205 2200,138 C2440,72 2680,195 2880,152"
          />
        </svg>
      </div>

      {/* Layer 4: Tall Front Swell */}
      <div className="ocean-wave-track ocean-wave-track--front">
        <svg viewBox="0 0 2880 240" preserveAspectRatio="none">
          <path
            fill="var(--wave-front)"
            d="M0,175 C280,108 540,218 820,158 C1080,100 1280,208 1440,175 C1720,108 1980,218 2260,158 C2520,100 2720,208 2880,175 L2880,240 L0,240 Z"
          />
        </svg>
      </div>

      {/* Floating Bubbles */}
      {(variant === 'hero' || variant === 'loader') && (
        <>
          <span className="ocean-bubble ocean-bubble--1" />
          <span className="ocean-bubble ocean-bubble--2" />
          <span className="ocean-bubble ocean-bubble--3" />
          <span className="ocean-bubble ocean-bubble--4" />
        </>
      )}

      {/* Right-Edge Wall Splash for Loader */}
      {variant === 'loader' && (
        <div className="ocean-loader-splash">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <span
              key={idx}
              className="ocean-splash-drop"
              style={
                {
                  '--dx': `${-10 - (idx % 4) * 11}px`,
                  '--dy': `${-36 - idx * 7}px`,
                  '--delay': `${(idx * 0.08).toFixed(2)}s`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
