// ═══════════════════════════════════════════════════════════════════════
//  AquaGo – Modern Split-Screen Auth Layout (Swiggy / Stripe inspired)
// ═══════════════════════════════════════════════════════════════════════

import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, Zap, Droplets, ArrowLeft } from 'lucide-react';
import { APP_CONFIG } from '../../config';

interface AuthSplitLayoutProps {
  currentRole: 'customer' | 'partner' | 'admin';
  title: string;
  subtitle: string;
  children: React.ReactNode;
  isAdminVariant?: boolean;
}

export default function AuthSplitLayout({
  currentRole,
  title,
  subtitle,
  children,
  isAdminVariant = false,
}: AuthSplitLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className={`auth-split-screen ${isAdminVariant ? 'auth-admin-dark-theme' : ''}`}>
      {/* ─── LEFT BRANDING PANEL (Desktop only) ─── */}
      <aside className="auth-brand-panel" aria-hidden="true">
        <div className="auth-panel-glow" />
        <div className="auth-panel-waves">
          <svg viewBox="0 0 800 200" preserveAspectRatio="none" className="auth-wave-svg wave-back">
            <path d="M0,60 C200,120 400,20 600,80 C700,110 750,40 800,60 L800,200 L0,200 Z" />
          </svg>
          <svg viewBox="0 0 800 200" preserveAspectRatio="none" className="auth-wave-svg wave-front">
            <path d="M0,90 C180,30 380,130 580,70 C680,40 740,100 800,90 L800,200 L0,200 Z" />
          </svg>
        </div>

        <div className="auth-brand-content">
          <Link to="/" className="auth-brand-logo" aria-label="Go to AquaGo Home">
            <div className="auth-logo-badge">
              <span className="logo-drop">💧</span>
            </div>
            <div className="auth-brand-text">
              <span className="brand-name">{APP_CONFIG.appName}</span>
              <span className="brand-tag">{APP_CONFIG.tagline}</span>
            </div>
          </Link>

          <div className="auth-promise-block">
            <h2 className="promise-headline">
              Pure, refreshing mineral water delivered in 2 hours.
            </h2>
            <p className="promise-sub">
              Doorstep fulfillment across Sarenga with strict hygienic standards.
            </p>
          </div>

          <div className="auth-feature-points">
            <div className="auth-point-item">
              <span className="point-icon-box">
                <Droplets size={18} />
              </span>
              <div>
                <strong>10-Stage RO+UV Purification</strong>
                <span>Certified pure with balanced essential minerals</span>
              </div>
            </div>

            <div className="auth-point-item">
              <span className="point-icon-box">
                <Zap size={18} />
              </span>
              <div>
                <strong>Express 2-Hour Doorstep Slots</strong>
                <span>Guaranteed fast delivery 6:00 AM – 10:00 PM</span>
              </div>
            </div>

            <div className="auth-point-item">
              <span className="point-icon-box">
                <ShieldCheck size={18} />
              </span>
              <div>
                <strong>Food-Grade Tamper-Sealed Jars</strong>
                <span>BPA-free sanitised containers for healthy homes</span>
              </div>
            </div>
          </div>

          <div className="auth-panel-footer">
            <span>📞 Support: {APP_CONFIG.supportPhone}</span>
            <span>•</span>
            <span>📍 {APP_CONFIG.address}</span>
          </div>
        </div>
      </aside>

      {/* ─── RIGHT FORM PANEL (Desktop & Mobile) ─── */}
      <main className="auth-form-panel">
        {/* Mobile-only slim top brand header */}
        <div className="auth-mobile-header">
          <Link to="/" className="mobile-header-logo" aria-label="Go to AquaGo Home">
            <span className="logo-drop">💧</span>
            <strong>{APP_CONFIG.appName}</strong>
          </Link>
          <button
            type="button"
            className="mobile-back-home-btn"
            onClick={() => navigate('/')}
            aria-label="Back to home"
          >
            <ArrowLeft size={18} />
            <span>Home</span>
          </button>
        </div>

        <div className="auth-form-inner-wrapper">
          {/* Role Switcher Pills at Top of Form */}
          <div className="auth-role-switcher" role="tablist" aria-label="Select Account Role">
            <button
              type="button"
              role="tab"
              aria-selected={currentRole === 'customer'}
              className={`role-pill ${currentRole === 'customer' ? 'active' : ''}`}
              onClick={() => {
                if (currentRole !== 'customer') {
                  const search = location.search;
                  navigate(`/login/customer${search}`);
                }
              }}
            >
              <span>Customer</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={currentRole === 'partner'}
              className={`role-pill ${currentRole === 'partner' ? 'active' : ''}`}
              onClick={() => {
                if (currentRole !== 'partner') {
                  navigate('/login/partner');
                }
              }}
            >
              <span>Delivery Partner</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={currentRole === 'admin'}
              className={`role-pill role-pill-admin ${currentRole === 'admin' ? 'active' : ''}`}
              onClick={() => {
                if (currentRole !== 'admin') {
                  navigate('/login/admin');
                }
              }}
              title="Operations Admin"
            >
              <span>Admin</span>
            </button>
          </div>

          {/* Form Header */}
          <div className="auth-card-header">
            <h1 className="auth-form-title">{title}</h1>
            <p className="auth-form-subtitle">{subtitle}</p>
          </div>

          {/* Form Content Slot */}
          <div className="auth-card-body">{children}</div>
        </div>
      </main>
    </div>
  );
}
