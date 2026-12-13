import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import HeroWaveSection from '../../components/landing/HeroWaveSection';
import { Button } from '../../components/ui';

interface LandingPageProps {
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function LandingPage({ onNotify: _onNotify }: LandingPageProps = {}) {
  const [activeFaq, setActiveFaq] = useState<number | null>(0);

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
              lab-tested drinking water jars to your doorstep within 2 hours.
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

      {/* C. COMPACT FAQS */}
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
