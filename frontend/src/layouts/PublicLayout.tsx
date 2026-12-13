// ═══════════════════════════════════════════════════════════════
//  AquaGo – Clean Public Website Layout & Modern Footer
// ═══════════════════════════════════════════════════════════════

import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Menu,
  X,
  Sun,
  Moon,
  Home,
  Info,
  Droplets,
  HelpCircle,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  User,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { APP_CONFIG } from '../config';
import { apiCustomer } from '../services/api';
import { Button } from '../components/ui';

const NAV_LINKS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'about', label: 'About', icon: Info },
  { id: 'services', label: 'Services', icon: Droplets },
  { id: 'why-us', label: 'Why Us', icon: Sparkles },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle },
  { id: 'contact', label: 'Contact', icon: Phone },
];

export default function PublicLayout() {
  const { user, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [siteInfo, setSiteInfo] = useState({
    businessName: APP_CONFIG.appName,
    phone: APP_CONFIG.supportPhone,
    email: '',
    address: APP_CONFIG.address,
    businessHoursText: APP_CONFIG.workingHours,
    deliveryZones: [] as string[],
    socialLinks: {
      whatsapp: '',
      instagram: APP_CONFIG.social.instagram,
      facebook: APP_CONFIG.social.facebook,
    },
  });
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    apiCustomer
      .getSettings()
      .then((res) => {
        const s: any = res?.settings;
        if (s) {
          setSiteInfo({
            businessName: s.businessName || APP_CONFIG.appName,
            phone: s.phone || APP_CONFIG.supportPhone,
            email: s.email ? String(s.email).trim() : '',
            address: s.address || APP_CONFIG.address,
            businessHoursText: s.businessHoursText || APP_CONFIG.workingHours,
            deliveryZones: Array.isArray(s.deliveryZones) ? s.deliveryZones : [],
            socialLinks: {
              whatsapp: s.socialLinks?.whatsapp || '',
              instagram: s.socialLinks?.instagram || APP_CONFIG.social.instagram,
              facebook: s.socialLinks?.facebook || APP_CONFIG.social.facebook,
            },
          });
        }
      })
      .catch(() => {
        // Safe defaults already set
      });
  }, []);

  // Scroll spy & navbar transparent-to-solid transition
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);

      const sections = ['faqs', 'services', 'about', 'home'];
      const scrollPos = window.scrollY + 180;

      for (const secId of sections) {
        const el = document.getElementById(secId);
        if (el && scrollPos >= el.offsetTop) {
          setActiveSection(secId);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Handle escape key to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    setActiveSection(id);
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else if (location.pathname !== '/') {
      navigate(`/#${id}`);
      setTimeout(() => {
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  };

  const handleAccountClick = () => {
    setMobileMenuOpen(false);
    if (!isAuthenticated) {
      navigate('/login');
    } else if (user?.role === 'admin') {
      navigate('/admin');
    } else if (user?.role === 'partner') {
      navigate('/partner');
    } else {
      navigate('/portal');
    }
  };

  return (
    <div className="public-wrapper">
      {/* ─── CLEAN MODERN NAVBAR ─── */}
      <nav id="navbar" className={`site-navbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="nav-container">
          {/* Logo on Left */}
          <Link
            to="/"
            className="brand-logo"
            onClick={() => {
              setActiveSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={`${APP_CONFIG.appName} Home`}
          >
            <div className="logo-icon-badge">
              <span className="logo-drop">💧</span>
            </div>
            <div className="brand-text">
              <span className="brand-title">{siteInfo.businessName}</span>
              <span className="brand-tagline">Pure Water Delivery</span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="desktop-nav-links">
            {NAV_LINKS.map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                className={`nav-item-btn ${activeSection === item.id ? 'active' : ''}`}
                onClick={() => scrollToSection(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>

          {/* Right Action Cluster */}
          <div className="nav-right-actions">
            {/* Theme Toggle Button */}
            <Button
              variant="icon"
              size="sm"
              className="theme-toggle-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} className="theme-icon sun" /> : <Moon size={18} className="theme-icon moon" />}
            </Button>

            {/* Login / Sign up Button */}
            <Button
              variant="secondary"
              size="sm"
              className="btn-nav-login-link desktop-only"
              onClick={handleAccountClick}
              aria-label={isAuthenticated ? 'Open My Account Portal' : 'Login or Sign up'}
              leftIcon={isAuthenticated ? <User size={16} /> : undefined}
            >
              {isAuthenticated ? 'My Account' : 'Login / Sign up'}
            </Button>

            {/* High-Contrast Black Pill "ORDER NOW" CTA */}
            <Button
              variant="primary"
              size="sm"
              className="btn-nav-order-demo desktop-only"
              onClick={() => {
                if (!isAuthenticated) navigate('/login');
                else navigate('/portal');
              }}
              aria-label="Order Water Now"
              rightIcon={<ArrowRight size={14} />}
            >
              ORDER NOW
            </Button>

            {/* Mobile Hamburger Toggle Button */}
            <Button
              variant="icon"
              size="sm"
              className={`mobile-hamburger-btn ${mobileMenuOpen ? 'active' : ''}`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </Button>
          </div>
        </div>
      </nav>

      {/* ─── RESPONSIVE MOBILE NAVIGATION DRAWER ─── */}
      <div
        className={`mobile-drawer-overlay ${mobileMenuOpen ? 'visible' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />

      <aside className={`mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`} aria-label="Mobile Navigation">
        <div className="mobile-drawer-header">
          <div className="drawer-logo">
            <span className="logo-drop">💧</span>
            <strong>{APP_CONFIG.appName}</strong>
          </div>
          <Button
            variant="icon"
            size="sm"
            className="drawer-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close Navigation"
          >
            <X size={22} />
          </Button>
        </div>

        <div className="mobile-drawer-body">
          <nav className="mobile-links-list">
            {NAV_LINKS.map((item) => {
              const IconComp = item.icon;
              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  className={`mobile-link-item ${activeSection === item.id ? 'active' : ''}`}
                  onClick={() => scrollToSection(item.id)}
                  fullWidth
                >
                  <IconComp size={20} className="mobile-link-icon" />
                  <span>{item.label}</span>
                  {activeSection === item.id && <span className="active-dot">•</span>}
                </Button>
              );
            })}
          </nav>

          <div className="mobile-drawer-cta-section">
            <Button
              variant="primary"
              className="btn-nav-prominent mobile-drawer-btn"
              onClick={handleAccountClick}
              fullWidth
              leftIcon={isAuthenticated ? <User size={18} /> : undefined}
            >
              {isAuthenticated ? 'My Account' : 'Login / Sign up'}
            </Button>
          </div>

          <div className="mobile-drawer-footer">
            <p className="drawer-hours">🕒 {siteInfo.businessHoursText}</p>
            <p className="drawer-contact">📞 {siteInfo.phone}</p>
            {siteInfo.email && <p className="drawer-contact">✉️ {siteInfo.email}</p>}
            <p className="drawer-location">📍 {siteInfo.address}</p>
          </div>
        </div>
      </aside>

      {/* ─── MAIN CONTENT OUTLET ─── */}
      <main className="public-main-content">
        <Outlet />
      </main>

      {/* ─── REDESIGNED MODERN DEEP-TEAL FOOTER ─── */}
      <footer id="contact" className="footer modern-teal-footer">
        {/* Top Wave-Shaped Edge */}
        <div className="footer-top-wave" aria-hidden="true">
          <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="footer-wave-svg">
            <path d="M0,32 C240,64 480,10 720,40 C960,70 1200,20 1440,32 L1440,80 L0,80 Z" />
          </svg>
        </div>

        {/* Ambient Faint Bubbles Pattern */}
        <div className="footer-bubbles-layer" aria-hidden="true" />

        <div className="container footer-container">
          <div className="footer-grid-3col">
            {/* Column 1: Brand & Identity */}
            <div className="footer-col footer-col-brand">
              <div className="footer-brand-header">
                <span className="footer-logo-drop">💧</span>
                <span className="footer-brand-title">{siteInfo.businessName}</span>
              </div>
              <p className="footer-tagline">Pure Water. Healthy Life.</p>
              <div className="footer-hours-badge">
                <Clock size={15} />
                <span>{siteInfo.businessHoursText}</span>
              </div>
              {siteInfo.deliveryZones.length > 0 && (
                <p className="footer-zones-note" style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: '0.5rem' }}>
                  Serviceable Zones: {siteInfo.deliveryZones.join(', ')}
                </p>
              )}
              <div className="footer-social-cluster">
                <a
                  href={APP_CONFIG.social.twitter}
                  target="_blank"
                  rel="noreferrer"
                  className="social-round-btn"
                  title="X (Twitter)"
                  aria-label="X (Twitter)"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <a
                  href={APP_CONFIG.social.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="social-round-btn"
                  title="Instagram"
                  aria-label="Instagram"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                </a>
                <a
                  href={APP_CONFIG.social.facebook}
                  target="_blank"
                  rel="noreferrer"
                  className="social-round-btn"
                  title="Facebook"
                  aria-label="Facebook"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Column 2: Quick Links */}
            <div className="footer-col footer-col-links">
              <h4 className="footer-heading">Quick Links</h4>
              <ul className="footer-nav-list">
                <li>
                  <Button variant="ghost" size="sm" className="footer-text-link" onClick={() => scrollToSection('about')}>
                    About AquaGo
                  </Button>
                </li>
                <li>
                  <Button variant="ghost" size="sm" className="footer-text-link" onClick={() => scrollToSection('services')}>
                    Pure Water Services
                  </Button>
                </li>
                <li>
                  <Button variant="ghost" size="sm" className="footer-text-link" onClick={() => scrollToSection('faqs')}>
                    Frequently Asked Questions
                  </Button>
                </li>
                <li>
                  <Link to="/login" className="footer-text-link">
                    Account Login & Registration
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Contact Block (Email shown ONLY if owner filled it in) */}
            <div className="footer-col footer-col-contact">
              <h4 className="footer-heading">Fast Contact & Support</h4>
              <div className="footer-contact-items">
                <a href={`tel:${siteInfo.phone}`} className="footer-contact-row">
                  <span className="contact-icon-pill">
                    <Phone size={15} />
                  </span>
                  <div>
                    <span className="contact-label">Phone Support</span>
                    <strong className="contact-val">{siteInfo.phone}</strong>
                  </div>
                </a>

                {siteInfo.email && (
                  <a href={`mailto:${siteInfo.email}`} className="footer-contact-row">
                    <span className="contact-icon-pill">
                      <span>✉️</span>
                    </span>
                    <div>
                      <span className="contact-label">Email Support</span>
                      <strong className="contact-val">{siteInfo.email}</strong>
                    </div>
                  </a>
                )}

                <a
                  href={
                    siteInfo.socialLinks.whatsapp ||
                    `https://wa.me/${siteInfo.phone.replace(/\D/g, '')}?text=Hi%20AquaGo,%20I%20would%20like%20to%20order%20water`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="footer-contact-row"
                >
                  <span className="contact-icon-pill wa-pill">
                    <MessageCircle size={15} />
                  </span>
                  <div>
                    <span className="contact-label">WhatsApp Order</span>
                    <strong className="contact-val">Direct Chat 24/7</strong>
                  </div>
                </a>

                <div className="footer-contact-row static-row">
                  <span className="contact-icon-pill">
                    <MapPin size={15} />
                  </span>
                  <div>
                    <span className="contact-label">Plant & Delivery Hub</span>
                    <span className="contact-address">{siteInfo.address}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Copyright Row */}
          <div className="footer-bottom-bar">
            <p className="copyright-text">
              © {new Date().getFullYear()} {siteInfo.businessName}. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
