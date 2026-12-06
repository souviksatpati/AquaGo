import { useState, useRef, useEffect, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

interface SwipeToLoginProps {
  label?: string;
  loadingLabel?: string;
  disabled?: boolean;
  disabledHint?: string;
  loading?: boolean;
  errorTrigger?: number;
  onSubmit: () => void | Promise<void>;
}

export default function SwipeToLogin({
  label = 'Swipe to log in',
  loadingLabel = 'Signing in…',
  disabled = false,
  disabledHint = 'Enter valid details to continue',
  loading = false,
  errorTrigger = 0,
  onSubmit,
}: SwipeToLoginProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0); // 0 to 1
  const [dragging, setDragging] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (errorTrigger > 0) {
      setProgress(0);
      setDragging(false);
      setShaking(true);
      const t = setTimeout(() => setShaking(false), 500);
      return () => clearTimeout(t);
    }
  }, [errorTrigger]);

  useEffect(() => {
    if (!loading && progress >= 0.85) {
      setProgress(0);
    }
  }, [loading]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || loading) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const handleSize = 48;
    maxTravelRef.current = Math.max(1, rect.width - handleSize - 8);
    startXRef.current = e.clientX - progress * maxTravelRef.current;
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled || loading) return;
    const delta = e.clientX - startXRef.current;
    const next = Math.min(1, Math.max(0, delta / maxTravelRef.current));
    setProgress(next);
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (progress >= 0.85) {
      setProgress(1);
      onSubmit();
    } else {
      setProgress(0);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || loading) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      setProgress(1);
      onSubmit();
    }
  };

  if (prefersReducedMotion) {
    return (
      <div className="swipe-submit-wrap">
        <button
          type="submit"
          className={`swipe-plain-btn ${shaking ? 'shake' : ''}`}
          disabled={disabled || loading}
          onClick={(e) => {
            e.preventDefault();
            if (!disabled && !loading) onSubmit();
          }}
        >
          {loading ? (
            <>
              <Loader2 size={18} className="spin-icon" />
              <span>{loadingLabel}</span>
            </>
          ) : (
            <>
              <span>{disabled ? disabledHint : label}</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    );
  }

  const handleLeftPx = 4 + progress * (trackRef.current ? Math.max(0, trackRef.current.clientWidth - 56) : 220);

  return (
    <div className="swipe-submit-wrap">
      <div
        ref={trackRef}
        className={`swipe-track ${disabled ? 'is-disabled' : ''} ${loading ? 'is-loading' : ''} ${shaking ? 'shake' : ''}`}
        aria-disabled={disabled || loading}
      >
        <div
          className="swipe-fill"
          style={{ width: `${Math.max(0, Math.min(100, progress * 100))}%` }}
        />

        <span className="swipe-track-label">
          {loading ? loadingLabel : disabled ? disabledHint : label}
        </span>

        <div
          role="button"
          tabIndex={disabled || loading ? -1 : 0}
          aria-label={label}
          aria-disabled={disabled || loading}
          className={`swipe-handle ${dragging ? 'is-dragging' : ''}`}
          style={{ transform: `translateX(${loading ? 'calc(100% - 4px)' : `${handleLeftPx}px`})` }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        >
          {loading ? <Loader2 size={20} className="spin-icon" /> : <ArrowRight size={20} />}
        </div>
      </div>
    </div>
  );
}
