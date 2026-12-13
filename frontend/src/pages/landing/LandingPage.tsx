// ═══════════════════════════════════════════════════════════════
//  AquaGo – Clean High-Converting Landing Page
// ═══════════════════════════════════════════════════════════════

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SERVICE_PRODUCTS, APP_CONFIG } from '../../config';
import { apiCustomer } from '../../services/api';
import HeroWaveSection from '../../components/landing/HeroWaveSection';
import { Button } from '../../components/ui';

interface LandingPageProps {
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function LandingPage({ onNotify: _onNotify }: LandingPageProps = {}) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  // FAQ accordion state
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [liveProducts, setLiveProducts] = useState<any[] | null>(null);
  const [businessHours, setBusinessHours] = useState(APP_CONFIG.workingHours);
  const [deliveryZones, setDeliveryZones] = useState<string[]>([]);

  useEffect(() => {
    apiCustomer
      .getMenu()
      .then((res) => {
        if (Array.isArray(res.products)) {
          setLiveProducts(res.products);
        }
      })
      .catch(() => {
        setLiveProducts(null);
      });

    apiCustomer
      .getSettings()
      .then((res) => {
        const s: any = res?.settings;
        if (s?.businessHoursText) setBusinessHours(s.businessHoursText);
        if (Array.isArray(s?.deliveryZones)) setDeliveryZones(s.deliveryZones);
      })
      .catch(() => { });
  }, []);

  // Animated stat counter state
  const [countersVisible, setCountersVisible] = useState(false);
  const [countHomes, setCountHomes] = useState(0);
  const [countYears, setCountYears] = useState(0);
  const [countOntime, setCountOntime] = useState(0);

  // Scroll reveal observer
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            if (entry.target.id === 'about') {
              setCountersVisible(true);
            }
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
    );

    sectionRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const addSectionRef = (el: HTMLElement | null) => {
    if (el && !sectionRefs.current.includes(el)) {
      sectionRefs.current.push(el);
    }
  };

  // Animate stat counters when About section enters view
  useEffect(() => {
    if (!countersVisible) return;

    let start = 0;
    const duration = 1500;
    const stepTime = 25;
    const totalSteps = duration / stepTime;

    const timer = setInterval(() => {
      start++;
      const progress = start / totalSteps;
      const ease = 1 - Math.pow(1 - progress, 3);

      setCountHomes(Math.round(ease * 50));
      setCountYears(Math.round(ease * 7));
      setCountOntime(Math.round(ease * 99));

      if (start >= totalSteps) {
        setCountHomes(50);
        setCountYears(7);
        setCountOntime(99);
        clearInterval(timer);
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [countersVisible]);

  // Auth-aware action router for service card orders
  const handleOrderProduct = () => {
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

  // 5 Short FAQs (zero mention of subscriptions)
  const faqs = [
    {
      q: 'What are your operational delivery hours?',
      a: 'We deliver all 7 days from 6:00 AM to 10:00 PM, including holidays. Express delivery arrives within 2 hours.',
    },
    {
      q: 'Which locations and areas are covered?',
      a: 'We provide complete doorstep delivery across Sarenga, Bankura, and neighboring areas within a 15km radius.',
    },
    {
      q: 'What payment modes are supported?',
      a: 'We accept UPI (GPay, PhonePe, Paytm), credit/debit cards, net banking, and Cash on Delivery at your doorstep.',
    },
    {
      q: 'How is the water purified and tested?',
      a: 'Our water undergoes certified 10-stage RO+UV purification with essential mineral retention, tested daily for 100% safety.',
    },
    {
      q: 'Is there a security deposit for jars?',
      a: 'Jar security deposits are fully refundable upon returning jars in good condition with zero hidden deductions.',
    },
  ];

  return (
    <div className="landing-page-flow">
      {/* ─── A. HERO AREA: ANIMATED WATER WAVES & DYNAMIC HERO (Matches Water Delivery Solutions) ─── */}
      <HeroWaveSection />

      {/* ─── C.1 ABOUT SECTION: PURE HEALTH IN EVERY DROP (With Wave Dividers) ─── */}
      <section className="about-redesign-section" id="about" ref={addSectionRef}>
        {/* Top Wave-Shaped Divider */}
        <div className="section-wave-top" aria-hidden="true">
          <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="section-wave-svg">
            <path d="M0,0 C360,50 720,10 1080,45 C1260,60 1380,20 1440,30 L1440,60 L0,60 Z" />
          </svg>
        </div>

        <div className="container about-container">
          <div className="about-split-grid">
            {/* Left Column: Visual Artwork Graphic Panel */}
            <div className="about-visual-panel">
              <div className="about-art-frame">
                <div className="about-mesh-bg" />
                <div className="about-water-ripples">
                  <div className="ripple r-1" />
                  <div className="ripple r-2" />
                  <div className="ripple r-3" />
                </div>
                <div className="about-hero-drop">
                  <span className="drop-emoji">💧</span>
                  <div className="drop-shine" />
                </div>
                {/* Floating Parallax Droplets */}
                <div className="floating-droplet fd-1">💧</div>
                <div className="floating-droplet fd-2">✨</div>
                <div className="floating-droplet fd-3">🌊</div>
                <div className="about-quality-badge glass">
                  <span className="badge-shield">🛡️</span>
                  <div>
                    <strong>10-Stage RO+UV</strong>
                    <span>Pure Mineral Balanced</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Copy & Animated Stat Cards */}
            <div className="about-copy-panel">
              <span className="section-eyebrow">Who We Are</span>
              <h2 className="about-title">Pure Health in Every Drop</h2>
              <p className="about-lead-paragraph">
                Sarenga&apos;s premier certified drinking water service, delivering 10-stage
                RO+UV purified mineral water directly to your home and office with zero hassle.
              </p>

              {/* 3 Glass Stat Cards with Animated Counters */}
              <div className="about-stats-grid" id="why-us">
                <div className="stat-card glass">
                  <span className="stat-icon">🏠</span>
                  <div className="stat-number">
                    {countHomes}K<span>+</span>
                  </div>
                  <span className="stat-label">Homes Trusted</span>
                </div>

                <div className="stat-card glass">
                  <span className="stat-icon">🏆</span>
                  <div className="stat-number">
                    {countYears}<span>+</span>
                  </div>
                  <span className="stat-label">Years of Service</span>
                </div>

                <div className="stat-card glass">
                  <span className="stat-icon">⚡</span>
                  <div className="stat-number">
                    {countOntime}<span>%</span>
                  </div>
                  <span className="stat-label">On-Time Drops</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Wave-Shaped Divider */}
        <div className="section-wave-bottom" aria-hidden="true">
          <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="section-wave-svg">
            <path d="M0,30 C280,10 640,55 980,25 C1180,5 1360,40 1440,25 L1440,60 L0,60 Z" />
          </svg>
        </div>
      </section>

      {/* ─── C.2 SERVICES: 20L JAR & COLD WATER JAR CARDS ONLY ─── */}
      <section className="services-clean-section" id="services" ref={addSectionRef}>
        <div className="container">
          <div className="section-header text-center">
            <div className="services-badge-row">
              <span className="badge-pill">Our Products</span>
              <span className="hours-pill-badge">⏰ {businessHours}</span>
            </div>
            <h2>Fresh Water On Demand</h2>
            <p className="section-subtitle">
              Pure mineral water delivered in certified hygienic jars.
              {deliveryZones.length > 0 ? ` Serviceable zones: ${deliveryZones.join(', ')}.` : ''}
            </p>
          </div>

          <div className="services-two-cards-grid">
            {(liveProducts !== null
              ? liveProducts.map((p) => ({
                id: p.id,
                name: p.name,
                badge: p.size || 'Pure Water',
                unit: p.size || 'Jar',
                icon: '💧',
                imageUrl: p.imageUrl,
                description: p.description || '10-stage RO+UV purified drinking water.',
              }))
              : SERVICE_PRODUCTS.map((p) => ({
                id: p.id,
                name: p.name,
                badge: p.badge,
                unit: p.unit,
                icon: p.icon,
                imageUrl: undefined,
                description: p.description,
              }))
            ).map((prod) => (
              <div key={prod.id} className="service-product-card glass">
                <div className="product-card-badge-row">
                  <span className="product-badge">{prod.badge}</span>
                  <span className="product-size-tag">{prod.unit}</span>
                </div>

                <div className="product-visual-circle">
                  {prod.imageUrl ? (
                    <img
                      src={prod.imageUrl}
                      alt={prod.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                    />
                  ) : (
                    <span className="product-emoji">{prod.icon}</span>
                  )}
                </div>

                <h3 className="product-title">{prod.name}</h3>
                <p className="product-desc">{prod.description}</p>

                <Button
                  variant="primary"
                  className="btn-product-order"
                  onClick={handleOrderProduct}
                  aria-label={`Order ${prod.name}`}
                  leftIcon={<ShoppingBag size={17} />}
                  fullWidth
                >
                  Order Now
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── C.4 FAQS: 5 QUESTIONS (ZERO SUB MENTIONS) ─── */}
      <section className="faqs-clean-section" id="faqs" ref={addSectionRef}>
        <div className="container">
          <div className="section-header text-center">
            <span className="badge-pill">FAQs</span>
            <h2>Common Questions</h2>
            <p className="section-subtitle">
              Everything you need to know about AquaGo pure water delivery.
            </p>
          </div>

          <div className="faqs-accordion-wrapper compact-faqs">
            {faqs.map((faq, index) => {
              const isOpen = activeFaq === index;
              return (
                <div key={faq.q} className={`faq-item glass ${isOpen ? 'open' : ''}`}>
                  <Button
                    variant="ghost"
                    className="faq-question-btn"
                    onClick={() => setActiveFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    fullWidth
                  >
                    <span>{faq.q}</span>
                    <span className="faq-arrow">{isOpen ? '−' : '+'}</span>
                  </Button>
                  {isOpen && (
                    <div className="faq-answer">
                      <p>{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
