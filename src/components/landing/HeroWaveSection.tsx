// ═══════════════════════════════════════════════════════════════
//  AquaGo – Hero Section with Continuous Animated Water Waves
// ═══════════════════════════════════════════════════════════════

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Droplets,
  ShieldCheck,
  Zap,
  Star,
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const TYPED_MESSAGES = [
  '10-Stage RO+UV Certified Pure Water',
  'Express 2-Hour Doorstep Delivery',
  'Hygienic 20L & Chilled Water Jars',
  'Trusted by 50,000+ Happy Families',
];

export default function HeroWaveSection() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  // Typewriter effect state
  const [typedText, setTypedText] = useState(TYPED_MESSAGES[0]);
  const [msgIndex, setMsgIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentMsg = TYPED_MESSAGES[msgIndex];
    const speed = isDeleting ? 35 : 75;

    const timer = setTimeout(() => {
      if (!isDeleting) {
        setTypedText(currentMsg.substring(0, typedText.length + 1));
        if (typedText.length + 1 === currentMsg.length) {
          setTimeout(() => setIsDeleting(true), 1800);
        }
      } else {
        setTypedText(currentMsg.substring(0, typedText.length - 1));
        if (typedText.length === 0) {
          setIsDeleting(false);
          setMsgIndex((prev) => (prev + 1) % TYPED_MESSAGES.length);
        }
      }
    }, speed);

    return () => clearTimeout(timer);
  }, [typedText, isDeleting, msgIndex]);

  const handlePrimaryCTA = () => {
    if (!isAuthenticated) {
      navigate('/login/customer');
    } else if (user?.role === 'admin') {
      navigate('/admin');
    } else if (user?.role === 'partner') {
      navigate('/partner');
    } else {
      navigate('/portal');
    }
  };

  const handleScrollToServices = (e: React.MouseEvent) => {
    e.preventDefault();
    const target = document.getElementById('services');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="home" className="hero-ocean-section" aria-label="AquaGo Hero">
      {/* ─── 1. AMBIENT BACKGROUND GLOW & WATER SHIMMER ─── */}
      <div className="hero-ocean-ambient" aria-hidden="true">
        <div className="ocean-radial-light" />
        <div className="ocean-caustic-beam" />
        <div className="floating-bubble bubble-1" />
        <div className="floating-bubble bubble-2" />
        <div className="floating-bubble bubble-3" />
        <div className="floating-bubble bubble-4" />
      </div>

      {/* ─── 2. HERO CONTENT WRAPPER ─── */}
      <div className="hero-ocean-container">
        <div className="hero-ocean-grid">
          {/* Left Column: Headline, Typewriter, Description, CTAs, Trust Chips */}
          <div className="hero-ocean-content">
            {/* Branding Eyebrow Pill */}
            <div className="hero-ocean-eyebrow">
              <span className="eyebrow-drop">💧</span>
              <span className="eyebrow-title">AquaGo Pure Water Delivery</span>
              <span className="eyebrow-badge">Sarenga & Bankura</span>
            </div>

            {/* Main Headline */}
            <h1 className="hero-ocean-title">
              Pure, Fresh Drinking Water <br />
              <span className="hero-ocean-gradient-text">Delivered to Your Doorstep</span>
            </h1>

            {/* Dynamic Animated Typewriter Line */}
            <div className="hero-typewriter-strip" aria-live="polite">
              <Sparkles size={16} className="typewriter-icon" />
              <span className="typewriter-text">{typedText}</span>
              <span className="typewriter-cursor" aria-hidden="true">|</span>
            </div>

            {/* Clear, High-Converting Hero Description */}
            <p className="hero-ocean-description">
              Certified 10-stage RO+UV mineral-balanced drinking water delivered to your home
              and office within 2 hours. Clean 20L jars, cold water cans, and easy online ordering.
            </p>

            {/* Call to Action Buttons */}
            <div className="hero-ocean-actions">
              <button
                type="button"
                onClick={handlePrimaryCTA}
                className="hero-btn-primary"
                id="hero-order-water-btn"
                aria-label="Order Water Now"
              >
                <span>{isAuthenticated ? 'Go to Dashboard' : 'Order Water Now'}</span>
                <ArrowRight size={18} className="btn-arrow-icon" />
              </button>

              <button
                type="button"
                onClick={handleScrollToServices}
                className="hero-btn-secondary"
                aria-label="View Products and Pricing"
              >
                <Droplets size={18} className="btn-drop-icon" />
                <span>View Products & Pricing</span>
              </button>
            </div>

            {/* Trust Highlights Row */}
            <div className="hero-trust-highlights">
              <div className="trust-highlight-item">
                <Zap size={16} className="trust-icon text-amber-400" />
                <span>2-Hour Express Delivery</span>
              </div>
              <div className="trust-highlight-item">
                <ShieldCheck size={16} className="trust-icon text-emerald-400" />
                <span>10-Stage RO+UV Certified</span>
              </div>
              <div className="trust-highlight-item">
                <Star size={16} className="trust-icon text-yellow-400" />
                <span>50K+ Happy Homes</span>
              </div>
            </div>
          </div>

          {/* Right Column: Animated 3D Water Jar & Live Fulfillment Card */}
          <div className="hero-ocean-visual">
            <div className="ocean-card-wrapper">
              {/* Central Premium Jar Graphic Frame */}
              <div className="ocean-jar-card">
                <div className="jar-badge-top">
                  <span className="jar-badge-dot" />
                  <span>100% Hygienic Tamper Seal</span>
                </div>

                {/* Illustrated Pure Water Can */}
                <div className="jar-illustration-box">
                  <div className="jar-aura-glow" />
                  <div className="jar-canister">
                    <div className="canister-neck" />
                    <div className="canister-cap" />
                    <div className="canister-body">
                      <div className="canister-water">
                        <div className="water-surface-wave" />
                        <div className="water-bubble wb-1" />
                        <div className="water-bubble wb-2" />
                        <div className="water-bubble wb-3" />
                      </div>
                      <div className="canister-label">
                        <div className="label-logo">💧 AquaGo</div>
                        <div className="label-sub">20L PURE MINERAL</div>
                        <div className="label-stars">★★★★★</div>
                      </div>
                      <div className="canister-highlight" />
                    </div>
                  </div>
                </div>

                {/* Mini Stat Badges */}
                <div className="jar-stats-row">
                  <div className="jar-mini-stat">
                    <strong>TDS &lt; 50</strong>
                    <span>Pure Minerals</span>
                  </div>
                  <div className="jar-mini-stat">
                    <strong>pH 7.2</strong>
                    <span>Balanced</span>
                  </div>
                  <div className="jar-mini-stat">
                    <strong>₹60</strong>
                    <span>Only per 20L</span>
                  </div>
                </div>
              </div>

              {/* Overlapping Floating Live Delivery Card */}
              <div className="floating-order-tracker">
                <div className="tracker-top-row">
                  <div className="tracker-pulsing-badge">
                    <span className="tracker-dot" />
                    <strong>Live Dispatch</strong>
                  </div>
                  <span className="tracker-eta">
                    <Clock size={12} />
                    <span>ETA: 14 mins</span>
                  </span>
                </div>

                <div className="tracker-body-row">
                  <div className="tracker-van-circle">
                    <Truck size={18} color="#0284c7" />
                  </div>
                  <div className="tracker-info">
                    <span className="tracker-title">Out for Delivery</span>
                    <span className="tracker-route">
                      <MapPin size={11} /> Sarenga Central • 2x 20L Cans
                    </span>
                  </div>
                  <div className="tracker-check">
                    <CheckCircle2 size={16} color="#10b981" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 3. CONTINUOUS FLOWING ANIMATED WATER WAVES (CSS/SVG) ─── */}
      <div className="hero-waves-container" aria-hidden="true">
        {/* Wave Layer 1 (Deepest Background Wave, slow fluid crawl) */}
        <div className="ocean-wave-layer wave-layer-back">
          <svg className="wave-svg-stream" viewBox="0 0 2880 160" preserveAspectRatio="none">
            <path
              fill="rgba(56, 189, 248, 0.35)"
              d="M0,64 C360,110 720,20 1080,75 C1260,105 1380,40 1440,64 C1800,110 2160,20 2520,75 C2700,105 2820,40 2880,64 L2880,160 L0,160 Z"
            />
          </svg>
        </div>

        {/* Wave Layer 2 (Middle Aqua Wave, reverse undulation) */}
        <div className="ocean-wave-layer wave-layer-mid">
          <svg className="wave-svg-stream" viewBox="0 0 2880 160" preserveAspectRatio="none">
            <path
              fill="rgba(125, 211, 252, 0.55)"
              d="M0,85 C240,40 600,120 960,60 C1140,30 1320,100 1440,85 C1680,40 2040,120 2400,60 C2580,30 2760,100 2880,85 L2880,160 L0,160 Z"
            />
          </svg>
        </div>

        {/* Wave Layer 3 (Soft Light Blue Crest Wave) */}
        <div className="ocean-wave-layer wave-layer-front">
          <svg className="wave-svg-stream" viewBox="0 0 2880 160" preserveAspectRatio="none">
            <path
              fill="rgba(224, 242, 254, 0.75)"
              d="M0,105 C320,70 640,135 1040,85 C1240,60 1360,115 1440,105 C1760,70 2080,135 2480,85 C2680,60 2800,115 2880,105 L2880,160 L0,160 Z"
            />
          </svg>
        </div>

        {/* Wave Layer 4 (Bottom-most Solid Wave merging seamlessly into the page background) */}
        <div className="ocean-wave-layer wave-layer-solid">
          <svg className="wave-svg-stream" viewBox="0 0 2880 160" preserveAspectRatio="none">
            <path
              className="wave-path-solid"
              d="M0,115 C360,85 720,140 1080,100 C1260,80 1380,125 1440,115 C1800,85 2160,140 2520,100 C2700,80 2820,125 2880,115 L2880,160 L0,160 Z"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
