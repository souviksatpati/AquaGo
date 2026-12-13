import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  ShieldCheck,
  Zap,
  Award,
  FlaskConical,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SERVICE_PRODUCTS, APP_CONFIG } from '../../config';
import { apiCustomer } from '../../services/api';
import HeroWaveSection from '../../components/landing/HeroWaveSection';
import { Button, Badge } from '../../components/ui';

interface LandingPageProps {
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function LandingPage({ onNotify: _onNotify }: LandingPageProps = {}) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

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
      .catch(() => setLiveProducts(null));

    apiCustomer
      .getSettings()
      .then((res) => {
        const s: any = res?.settings;
        if (s?.businessHoursText) setBusinessHours(s.businessHoursText);
        if (Array.isArray(s?.deliveryZones)) setDeliveryZones(s.deliveryZones);
      })
      .catch(() => {});
  }, []);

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

  const faqs = [
    {
      q: 'What are your delivery hours?',
      a: 'We deliver 7 days a week from 6:00 AM to 10:00 PM, usually within 2 hours.',
    },
    {
      q: 'Which areas are covered?',
      a: 'Doorstep delivery across Sarenga, Bankura, and nearby zones within 15 km.',
    },
    {
      q: 'What payment modes are supported?',
      a: 'Cash on Delivery (COD) is active now; UPI and online payments are coming soon.',
    },
    {
      q: 'How is the water purified?',
      a: '10-stage RO+UV purification with balanced minerals, tested daily for safety.',
    },
    {
      q: 'Is there a jar deposit?',
      a: 'Jar deposits are 100% refundable upon returning jars in good condition.',
    },
  ];

  const productList = (
    liveProducts !== null
      ? liveProducts.map((p) => ({
          id: p.id,
          name: p.name,
          size: p.size || '20L',
          icon: '💧',
          imageUrl: p.imageUrl,
        }))
      : SERVICE_PRODUCTS.map((p) => ({
          id: p.id,
          name: p.name,
          size: p.unit || '20L',
          icon: p.icon,
          imageUrl: undefined,
        }))
  );

  return (
    <div className="landing-page-flow">
      {/* A. HERO WITH OCEAN WAVES (flows seamlessly into About via --section-bg) */}
      <HeroWaveSection />

      {/* B. COMPACT ABOUT */}
      <section className="compact-section compact-section--about" id="about">
        <div className="compact-inner">
          <div className="compact-head">
            <h2>Pure Health in Every Drop</h2>
            <p>
              Sarenga &amp; Bankura&apos;s 10-stage RO+UV water service, delivering sealed,
              lab-tested mineral water jars to your doorstep within 2 hours.
            </p>
          </div>

          <div className="about-stat-chips">
            <div className="about-stat-chip">
              <strong>50K+</strong>
              <span>Homes</span>
            </div>
            <div className="about-stat-chip">
              <strong>7+</strong>
              <span>Years</span>
            </div>
            <div className="about-stat-chip">
              <strong>99%</strong>
              <span>On-Time</span>
            </div>
          </div>
        </div>
      </section>

      {/* C. COMPACT WHY US (2x2 on phones) */}
      <section className="compact-section compact-section--why" id="why-us">
        <div className="compact-inner">
          <div className="compact-head">
            <h2>Why AquaGo</h2>
          </div>

          <div className="why-us-grid-2x2">
            <div className="why-us-mini-card">
              <span className="why-us-mini-icon"><ShieldCheck size={18} /></span>
              <span>10-Stage RO+UV</span>
            </div>
            <div className="why-us-mini-card">
              <span className="why-us-mini-icon"><Zap size={18} /></span>
              <span>2-Hour Express Drop</span>
            </div>
            <div className="why-us-mini-card">
              <span className="why-us-mini-icon"><Award size={18} /></span>
              <span>Tamper-Sealed Jars</span>
            </div>
            <div className="why-us-mini-card">
              <span className="why-us-mini-icon"><FlaskConical size={18} /></span>
              <span>Lab-Tested Daily</span>
            </div>
          </div>
        </div>
      </section>

      {/* D. COMPACT PRODUCTS (Horizontal scroll-snap on phones, no prices) */}
      <section className="compact-section compact-section--products" id="services">
        <div className="compact-inner">
          <div className="compact-head">
            <h2>Our Products</h2>
            <p>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Clock size={14} /> {businessHours}
              </span>
              {deliveryZones.length > 0 ? ` • ${deliveryZones.join(', ')}` : ''}
            </p>
          </div>

          <div className="products-scroll-row">
            {productList.map((prod) => (
              <article key={prod.id} className="product-compact-card">
                <div className="product-compact-media">
                  {prod.imageUrl ? (
                    <img src={prod.imageUrl} alt={prod.name} loading="lazy" />
                  ) : (
                    <span>{prod.icon}</span>
                  )}
                </div>

                <h3 className="product-compact-name">{prod.name}</h3>
                <Badge variant="info">{prod.size}</Badge>

                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  leftIcon={<ShoppingBag size={15} />}
                  onClick={handleOrderProduct}
                >
                  Order
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* E. COMPACT FAQS */}
      <section className="compact-section compact-section--faqs" id="faqs">
        <div className="compact-inner">
          <div className="compact-head">
            <h2>Common Questions</h2>
          </div>

          <div className="faqs-compact-list">
            {faqs.map((faq, index) => {
              const isOpen = activeFaq === index;
              return (
                <div key={faq.q} className="faq-compact-item">
                  <Button
                    variant="ghost"
                    className="faq-compact-btn"
                    onClick={() => setActiveFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    rightIcon={isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  >
                    {faq.q}
                  </Button>
                  {isOpen && <p className="faq-compact-answer">{faq.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
