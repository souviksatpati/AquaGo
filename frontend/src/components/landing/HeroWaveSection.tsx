// ═══════════════════════════════════════════════════════════════
//  AquaGo – Hero Section with Continuous Animated Water Waves
// ═══════════════════════════════════════════════════════════════

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  Star,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui';
import OceanWaves from '../OceanWaves';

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
      navigate('/login');
    } else if (user?.role === 'admin') {
      navigate('/admin');
    } else if (user?.role === 'partner') {
      navigate('/partner');
    } else if (user?.role === 'dealer') {
      navigate('/dealer');
    } else {
      navigate('/portal');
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

            {/* Call to Action Button */}
            <div className="hero-ocean-actions">
              <Button
                variant="primary"
                size="lg"
                onClick={handlePrimaryCTA}
                className="hero-btn-primary"
                id="hero-order-water-btn"
                aria-label="Order Water Now"
                rightIcon={<ArrowRight size={18} className="btn-arrow-icon" />}
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Order Water Now'}
              </Button>
            </div>

            {/* Trust Highlights Row */}
            <div className="hero-trust-highlights">
              <div className="trust-highlight-item">
                <Zap size={16} className="trust-icon" color="#fde047" />
                <span>2-Hour Express Delivery</span>
              </div>
              <div className="trust-highlight-item">
                <ShieldCheck size={16} className="trust-icon" color="#6ee7b7" />
                <span>10-Stage RO+UV Certified</span>
              </div>
              <div className="trust-highlight-item">
                <Star size={16} className="trust-icon" color="#7dd3fc" />
                <span>50K+ Happy Homes</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 3. CONTINUOUS FLOWING ANIMATED OCEAN WAVES ─── */}
      <OceanWaves variant="hero" />
    </section>
  );
}
