import { useState, useRef, useEffect, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '../ui';

interface SwipeToLoginProps {
  label?: string;
  loadingLabel?: string;
  fallbackLabel?: string;
  loading?: boolean;
  errorTrigger?: number;
  onSubmit: () => void | Promise<void>;
}

export default function SwipeToLogin({
  label = 'Swipe to log in',
  loadingLabel = 'Signing in…',
  fallbackLabel = 'Trouble swiping? Tap here to log in',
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
  const submittedRef = useRef(false);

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
      submittedRef.current = false;
      setProgress(0);
      setDragging(false);
      setShaking(true);
      const t = setTimeout(() => setShaking(false), 500);
      return () => clearTimeout(t);
    }
  }, [errorTrigger]);

  useEffect(() => {
    if (!loading) {
      submittedRef.current = false;
      if (progress >= 0.85) {
        setProgress(0);
      }
    }
  }, [loading]);

  const triggerSubmit = () => {
    if (loading || submittedRef.current) return;
    submittedRef.current = true;
    Promise.resolve(onSubmit()).finally(() => {
      submittedRef.current = false;
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (loading) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const handleSize = 48;
    maxTravelRef.current = Math.max(1, rect.width - handleSize - 8);
    startXRef.current = e.clientX - progress * maxTravelRef.current;
    setDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // synthetic pointer events in tests may not support pointer capture
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || loading) return;
    const delta = e.clientX - startXRef.current;
    const next = Math.min(1, Math.max(0, delta / maxTravelRef.current));
    setProgress(next);
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (progress >= 0.85) {
      setProgress(1);
      triggerSubmit();
    } else {
      setProgress(0);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (loading) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      setProgress(1);
      triggerSubmit();
    }
  };

  if (prefersReducedMotion) {
    return (
      <div className="swipe-submit-wrap">
        <Button
          type="submit"
          variant="primary"
          fullWidth
          className={`swipe-plain-btn ${shaking ? 'shake' : ''}`}
          loading={loading}
          onClick={(e) => {
            e.preventDefault();
            triggerSubmit();
          }}
          rightIcon={<ArrowRight size={18} />}
        >
          {loading ? loadingLabel : label}
        </Button>
      </div>
    );
  }

  const handleLeftPx = 4 + progress * (trackRef.current ? Math.max(0, trackRef.current.clientWidth - 56) : 220);

  return (
    <div className="swipe-submit-wrap">
      <div
        ref={trackRef}
        className={`swipe-track ${loading ? 'is-loading' : ''} ${shaking ? 'shake' : ''}`}
        aria-busy={loading}
      >
        <div
          className="swipe-fill"
          style={{ width: `${Math.max(0, Math.min(100, progress * 100))}%` }}
        />

        <span className="swipe-track-label">
          {loading ? loadingLabel : label}
        </span>

        <div
          role="button"
          tabIndex={loading ? -1 : 0}
          aria-label={label}
          aria-disabled={loading}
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

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="swipe-fallback-btn"
        disabled={loading}
        onClick={triggerSubmit}
      >
        {fallbackLabel}
      </Button>
    </div>
  );
}
