import { useNavigate } from 'react-router-dom';
import ServiceCard from '../components/ServiceCard';
import TestimonialCard from '../components/TestimonialCard';
import Footer from '../components/Footer';
import { services, howItWorksSteps } from '../data/services';
import { testimonials } from '../data/testimonials';

export default function HomePage() {
  const navigate = useNavigate();

  const handleNav = (path: string) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-bg">
          <div className="wave wave1"></div>
          <div className="wave wave2"></div>
          <div className="wave wave3"></div>
          <div className="bubble b1"></div>
          <div className="bubble b2"></div>
          <div className="bubble b3"></div>
          <div className="bubble b4"></div>
        </div>
        <div className="hero-content">
          <div className="hero-text">
            <span className="hero-badge">🚚 Free Delivery in 2 Hours</span>
            <h1>Pure Water<br /><em>Delivered Fresh</em><br />To Your Door</h1>
            <p>Premium RO-purified water jars delivered across the city. Trusted by 50,000+ families in India.</p>
            <div className="hero-btns">
              <button className="btn-primary btn-lg" onClick={() => handleNav('/order')}>
                Order Now 🛒
              </button>
              <button className="btn-outline btn-lg" onClick={() => handleNav('/plans')}>
                View Plans
              </button>
            </div>
            <div className="hero-stats">
              <div className="stat">
                <strong>50K+</strong><span>Happy Customers</span>
              </div>
              <div className="stat">
                <strong>2 Hr</strong><span>Delivery</span>
              </div>
              <div className="stat">
                <strong>100%</strong><span>RO Purified</span>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="jar-card glass">
              <div className="jar-img">🫙</div>
              <div>
                <h3>20L Premium Jar</h3>
                <p>₹60 / jar</p>
                <button className="btn-primary btn-sm" onClick={() => handleNav('/order')}>
                  Add to Order
                </button>
              </div>
            </div>
            <div className="jar-float">💧</div>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="services section-pad">
        <div className="container">
          <div className="section-header">
            <span className="badge-pill">Why AquaGo</span>
            <h2>Everything You Need,<br />Nothing You Don't</h2>
          </div>
          <div className="services-grid">
            {services.map((s, i) => (
              <ServiceCard key={s.title} service={s} delay={i > 0 ? `${i * 0.1}s` : undefined} />
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-it-works section-pad">
        <div className="container">
          <div className="section-header">
            <span className="badge-pill">Simple Process</span>
            <h2>Order in 3 Easy Steps</h2>
          </div>
          <div className="steps-row">
            {howItWorksSteps.map((step, i) => (
              <div key={step.number}>
                {i > 0 && <div className="step-arrow">→</div>}
                <div className="step-card">
                  <div className="step-num">{step.number}</div>
                  <div className="step-icon">{step.icon}</div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="testimonials section-pad">
        <div className="container">
          <div className="section-header">
            <span className="badge-pill">Customer Love</span>
            <h2>What Our Customers Say</h2>
          </div>
          <div className="testi-grid">
            {testimonials.map((t) => (
              <TestimonialCard key={t.name} testimonial={t} />
            ))}
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="cta-banner section-pad">
        <div className="container">
          <div className="cta-box glass">
            <h2>Start Your Subscription Today</h2>
            <p>First delivery FREE for new subscribers. No hidden charges.</p>
            <button className="btn-primary btn-lg" onClick={() => handleNav('/plans')}>
              Explore Plans →
            </button>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
