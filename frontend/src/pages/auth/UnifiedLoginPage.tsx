import { useState, useEffect, useRef, type FormEvent, type FocusEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Droplets,
  Sun,
  Moon,
  Home,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  Phone,
  Building2,
  MapPin,
  FileText,
  Truck,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { isGoogleAuthEnabled, getGoogleOAuthStartUrl, GoogleLogo } from '../../auth/googleAuth';
import SwipeToLogin from '../../components/auth/SwipeToLogin';
import { evaluatePasswordStrength } from '../../components/auth/WaterAuthShell';
import { Button } from '../../components/ui';
import OceanWaves from '../../components/OceanWaves';
import {
  validateUnifiedAuthForm,
  reverseGeocodeCoordinates,
} from '../../utils/authValidation';
import type { NotificationType } from '../../types';

export type UnifiedRole = 'customer' | 'dealer' | 'partner' | 'admin';
type AuthMode = 'login' | 'signup';

const LAST_ROLE_KEY = 'ago_last_login_role';

const ROLE_META: Record<
  UnifiedRole,
  {
    label: string;
    heroTitle: string;
    heroSubtitle: string;
    portalPath: string;
    supportsSignup: boolean;
  }
> = {
  customer: {
    label: 'Customer',
    heroTitle: 'Customer Sign In',
    heroSubtitle: 'Order fresh 20L jars & track doorstep delivery',
    portalPath: '/portal',
    supportsSignup: true,
  },
  dealer: {
    label: 'Dealer',
    heroTitle: 'Dealer Portal',
    heroSubtitle: 'Wholesale bulk water ordering & billing',
    portalPath: '/dealer',
    supportsSignup: true,
  },
  partner: {
    label: 'Delivery Partner',
    heroTitle: 'Delivery Partner',
    heroSubtitle: 'Manage assigned drops & daily earnings',
    portalPath: '/partner',
    supportsSignup: true,
  },
  admin: {
    label: 'Owner',
    heroTitle: 'Owner Console',
    heroSubtitle: 'Operations, stock, dealers & fleet control',
    portalPath: '/admin',
    supportsSignup: false,
  },
};

function parseRole(raw: string | null): UnifiedRole | null {
  if (!raw) return null;
  const val = raw.toLowerCase();
  if (val === 'customer' || val === 'dealer' || val === 'partner' || val === 'admin') {
    return val;
  }
  if (val === 'owner') return 'admin';
  return null;
}

interface UnifiedLoginPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function UnifiedLoginPage({ onNotify }: UnifiedLoginPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const {
    customer,
    customerToken,
    dealer,
    dealerToken,
    partner,
    partnerToken,
    admin,
    adminToken,
    isLoading,
    loginCustomer,
    registerCustomer,
    loginDealer,
    registerDealer,
    loginPartner,
    registerPartner,
    loginAdmin,
  } = useAuth();

  const initialRole = (): UnifiedRole => {
    const fromUrl = parseRole(searchParams.get('role'));
    if (fromUrl) return fromUrl;
    try {
      const saved = parseRole(localStorage.getItem(LAST_ROLE_KEY));
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
    return 'customer';
  };

  const [role, setRole] = useState<UnifiedRole>(initialRole);
  const [mode, setMode] = useState<AuthMode>(() =>
    searchParams.get('mode') === 'signup' && initialRole() !== 'admin' ? 'signup' : 'login'
  );

  // Shared login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Signup fields (shared/role-specific)
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [homeLat, setHomeLat] = useState<number | undefined>(undefined);
  const [homeLng, setHomeLng] = useState<number | undefined>(undefined);
  const [locLoading, setLocLoading] = useState(false);
  const [locFallbackHint, setLocFallbackHint] = useState('');
  const [gstin, setGstin] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [validationSummary, setValidationSummary] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorTrigger, setErrorTrigger] = useState(0);
  const [vpHeight, setVpHeight] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const addrInputRef = useRef<HTMLInputElement>(null);
  const [pendingApprovalInfo, setPendingApprovalInfo] = useState<{
    role: 'dealer' | 'partner';
    title: string;
    message: string;
  } | null>(null);

  // Track mobile virtual keyboard height via visualViewport
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const updateHeight = () => setVpHeight(Math.round(vv.height));
    updateHeight();
    vv.addEventListener('resize', updateHeight);
    return () => vv.removeEventListener('resize', updateHeight);
  }, []);

  // Sync URL role changes (e.g., browser back/forward or redirect)
  useEffect(() => {
    const urlRole = parseRole(searchParams.get('role'));
    if (urlRole && urlRole !== role) {
      setRole(urlRole);
      if (urlRole === 'admin') setMode('login');
    }
  }, [searchParams]);

  // Redirect if active role already has a valid session
  useEffect(() => {
    if (isLoading || pendingApprovalInfo) return;
    if (role === 'customer' && customer && customerToken) {
      navigate('/portal', { replace: true });
    } else if (role === 'dealer' && dealer && dealerToken) {
      navigate('/dealer', { replace: true });
    } else if (role === 'partner' && partner && partnerToken) {
      navigate('/partner', { replace: true });
    } else if (role === 'admin' && admin && adminToken) {
      navigate('/admin', { replace: true });
    }
  }, [isLoading, pendingApprovalInfo, role, customer, customerToken, dealer, dealerToken, partner, partnerToken, admin, adminToken, navigate]);

  const handleSelectRole = (nextRole: UnifiedRole) => {
    if (nextRole === role) return;
    setRole(nextRole);
    try {
      localStorage.setItem(LAST_ROLE_KEY, nextRole);
    } catch {
      // ignore
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('role', nextRole);
    if (nextRole === 'admin') {
      setMode('login');
      nextParams.delete('mode');
    }
    setSearchParams(nextParams, { replace: true });
    setErrorMsg('');
    setValidationSummary('');
    setFieldErrors({});
    setLocFallbackHint('');
    setPassword('');
    setConfirmPassword('');
    setPendingApprovalInfo(null);
  };

  const handleSwitchMode = (nextMode: AuthMode) => {
    if (role === 'admin' && nextMode === 'signup') return;
    setMode(nextMode);
    setErrorMsg('');
    setValidationSummary('');
    setFieldErrors({});
    setLocFallbackHint('');
    setPendingApprovalInfo(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('role', role);
    if (nextMode === 'signup') nextParams.set('mode', 'signup');
    else nextParams.delete('mode');
    setSearchParams(nextParams, { replace: true });
  };

  const pwStrength = evaluatePasswordStrength(password);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setValidationSummary('');
  };

  const handleCaptureLocation = () => {
    if (!navigator.geolocation) {
      onNotify?.('Location is not supported by your browser.', 'warning');
      return;
    }
    setLocLoading(true);
    setLocFallbackHint('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setHomeLat(lat);
        setHomeLng(lng);

        const resolvedAddress = await reverseGeocodeCoordinates(lat, lng);
        setLocLoading(false);

        if (resolvedAddress) {
          setAddress(resolvedAddress);
          clearFieldError(role === 'dealer' ? 'businessAddress' : 'homeAddress');
          setLocFallbackHint('');
          onNotify?.('Location pinned and address filled!', 'success');
        } else {
          setLocFallbackHint('We pinned your location. Please also type your address.');
          setTimeout(() => addrInputRef.current?.focus(), 50);
          onNotify?.('Location pinned! Please type your address below.', 'info');
        }
      },
      () => {
        setLocLoading(false);
        onNotify?.('Location access denied. You can still sign up by typing your address.', 'info');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const focusFirstInvalidField = (orderedFields: string[]) => {
    const firstKey = orderedFields[0];
    if (!firstKey || !formRef.current) return;
    const inputEl = formRef.current.querySelector<HTMLInputElement>(
      `[data-field="${firstKey}"] input, input[data-field="${firstKey}"]`
    );
    if (inputEl) {
      inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => inputEl.focus(), 80);
    }
  };

  const handleFormFocusCapture = (e: FocusEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 120);
    }
  };

  const handleSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;

    const validation = validateUnifiedAuthForm({
      role,
      mode,
      identifier,
      password,
      confirmPassword,
      name,
      businessName,
      contactName,
      mobile,
      email,
      address,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setValidationSummary(validation.summary);
      setErrorMsg('');
      setErrorTrigger((n) => n + 1);
      focusFirstInvalidField(validation.orderedFields);
      return;
    }

    setErrorMsg('');
    setValidationSummary('');
    setFieldErrors({});
    setLoading(true);
    try {
      localStorage.setItem(LAST_ROLE_KEY, role);
    } catch {
      // ignore
    }

    try {
      if (mode === 'login') {
        if (role === 'customer') {
          await loginCustomer(identifier.trim(), password, rememberMe);
          onNotify?.('Welcome back!', 'success');
          navigate('/portal');
        } else if (role === 'dealer') {
          await loginDealer(identifier.trim(), password, rememberMe);
          onNotify?.('Signed in to Dealer Portal', 'success');
          navigate('/dealer');
        } else if (role === 'partner') {
          await loginPartner(identifier.trim(), password, rememberMe);
          onNotify?.('Signed in to Partner Portal', 'success');
          navigate('/partner');
        } else {
          await loginAdmin(identifier.trim(), password, rememberMe);
          onNotify?.('Welcome to Owner Console', 'success');
          navigate('/admin');
        }
      } else {
        if (role === 'customer') {
          await registerCustomer({
            name: name.trim(),
            phone: mobile.trim(),
            email: email.trim(),
            password,
          });
          onNotify?.('Account created! Welcome to AquaGo.', 'success');
          navigate('/portal');
        } else if (role === 'dealer') {
          await registerDealer({
            businessName: businessName.trim(),
            contactName: contactName.trim(),
            mobile: mobile.trim(),
            email: email.trim(),
            businessAddress: address.trim(),
            gstin: gstin.trim() || undefined,
            password,
          });
          setPendingApprovalInfo({
            role: 'dealer',
            title: 'Application received. Waiting for owner approval',
            message: `Thank you, ${businessName.trim()}! Your dealer registration has been submitted and is waiting for owner approval.`,
          });
          onNotify?.('Dealer application submitted for owner approval.', 'info');
        } else if (role === 'partner') {
          await registerPartner({
            name: name.trim(),
            phone: mobile.trim(),
            email: email.trim(),
            password,
            homeAddress: address.trim(),
            address: address.trim(),
            homeLat,
            homeLng,
          });
          setPendingApprovalInfo({
            role: 'partner',
            title: 'Application received. Waiting for owner approval',
            message: `Thank you, ${name.trim()}! Your delivery partner application is waiting for owner approval.`,
          });
          onNotify?.('Partner application submitted for approval.', 'info');
        }
      }
    } catch (err: any) {
      if (err?.data?.fieldErrors && typeof err.data.fieldErrors === 'object') {
        setFieldErrors(err.data.fieldErrors);
      }
      setErrorMsg(err?.message || 'Authentication failed. Please check your details.');
      setErrorTrigger((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  const meta = ROLE_META[role];

  return (
    <div
      className={`water-auth-page unified-auth-page role-accent-${role}`}
      style={vpHeight ? ({ '--auth-vp-height': `${vpHeight}px` } as React.CSSProperties) : undefined}
    >
      {/* Animated water background */}
      <div className="water-auth-bg" aria-hidden="true">
        <div className="water-ripple ripple-1" />
        <div className="water-ripple ripple-2" />
        <OceanWaves variant="auth" />
      </div>

      {/* Compact Top Utility Bar */}
      <header className="water-auth-topbar unified-topbar">
        <Link to="/" className="water-back-link">
          <Home size={16} />
          <span>Home</span>
        </Link>

        <div className="unified-hero-brand">
          <span className="water-droplet-logo small">
            <Droplets size={18} />
          </span>
          <span className="water-brand-name">AquaGo</span>
        </div>

        <Button
          variant="icon"
          size="sm"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
      </header>

      <main className="unified-auth-main">
        {/* Compact Water Hero */}
        <div className="unified-auth-hero">
          <h1 className="unified-hero-title">{meta.heroTitle}</h1>
          <p className="unified-hero-sub">{meta.heroSubtitle}</p>
        </div>

        {/* Sketch Container: Top Tabs -> Rounded Sheet -> Bottom Tabs */}
        <div className="unified-auth-stack">
          {/* TOP ROLE TABS: Customer | Dealer */}
          <div className="unified-role-pair unified-role-pair--top" role="tablist" aria-label="Primary Portals">
            <Button
              role="tab"
              aria-selected={role === 'customer'}
              variant={role === 'customer' ? 'primary' : 'ghost'}
              className={`unified-role-tab ${role === 'customer' ? 'is-active' : ''}`}
              onClick={() => handleSelectRole('customer')}
              leftIcon={<UserIcon size={16} />}
            >
              Customer
            </Button>
            <Button
              role="tab"
              aria-selected={role === 'dealer'}
              variant={role === 'dealer' ? 'primary' : 'ghost'}
              className={`unified-role-tab ${role === 'dealer' ? 'is-active' : ''}`}
              onClick={() => handleSelectRole('dealer')}
              leftIcon={<Building2 size={16} />}
            >
              Dealer
            </Button>
          </div>

          {/* CENTER ROUNDED WHITE SHEET */}
          <section
            className={`unified-auth-sheet ${mode === 'signup' ? 'unified-auth-sheet--signup' : ''}`}
            key={role}
          >
            {pendingApprovalInfo ? (
              <div className="water-auth-success">
                <CheckCircle2 size={32} />
                <h2 style={{ margin: '0.25rem 0', fontSize: '1.15rem' }}>{pendingApprovalInfo.title}</h2>
                <p style={{ margin: 0 }}>{pendingApprovalInfo.message}</p>
                <div style={{ display: 'flex', gap: '0.6rem', width: '100%', marginTop: '0.75rem' }}>
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => navigate(pendingApprovalInfo.role === 'dealer' ? '/dealer' : '/partner')}
                  >
                    View Status
                  </Button>
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      setPendingApprovalInfo(null);
                      handleSwitchMode('login');
                    }}
                  >
                    Sign In
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {/* Log In | Sign Up Toggle (pinned above scroll area) */}
                {meta.supportsSignup && (
                  <div className="unified-sheet-header">
                    <div className="unified-mode-switch" role="tablist" aria-label="Auth Mode">
                      <Button
                        role="tab"
                        aria-selected={mode === 'login'}
                        variant={mode === 'login' ? 'primary' : 'ghost'}
                        size="sm"
                        className={`unified-mode-btn ${mode === 'login' ? 'is-active' : ''}`}
                        onClick={() => handleSwitchMode('login')}
                        fullWidth
                      >
                        Log In
                      </Button>
                      <Button
                        role="tab"
                        aria-selected={mode === 'signup'}
                        variant={mode === 'signup' ? 'primary' : 'ghost'}
                        size="sm"
                        className={`unified-mode-btn ${mode === 'signup' ? 'is-active' : ''}`}
                        onClick={() => handleSwitchMode('signup')}
                        fullWidth
                      >
                        Sign Up
                      </Button>
                    </div>
                  </div>
                )}

                <div className="unified-sheet-body" onFocusCapture={handleFormFocusCapture}>
                {errorMsg && (
                  <div className="water-auth-error" role="alert">
                    <AlertCircle size={16} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form ref={formRef} onSubmit={handleSubmit} className="water-auth-form unified-auth-form" autoComplete="on" noValidate>
                  {mode === 'login' ? (
                    <>
                      <div className="water-field" data-field="identifier">
                        <label htmlFor={`login-id-${role}`}>
                          {role === 'admin' ? 'Owner Email or ID' : 'Email or Mobile Number'}
                        </label>
                        <div className="water-input-wrap">
                          <Mail size={17} className="water-input-icon" />
                          <input
                            id={`login-id-${role}`}
                            name="username"
                            type="text"
                            autoComplete="username"
                            placeholder={role === 'admin' ? 'Enter owner email' : 'Email or 10-digit mobile'}
                            value={identifier}
                            onChange={(e) => { setIdentifier(e.target.value); clearFieldError('identifier'); }}
                          />
                        </div>
                        {fieldErrors.identifier && <small className="field-inline-error">{fieldErrors.identifier}</small>}
                      </div>

                      <div className="water-field" data-field="password">
                        <label htmlFor={`login-pw-${role}`}>Password</label>
                        <div className="water-input-wrap">
                          <Lock size={17} className="water-input-icon" />
                          <input
                            id={`login-pw-${role}`}
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => { setPassword(e.target.value); clearFieldError('password'); }}
                          />
                          <Button
                            variant="icon"
                            size="sm"
                            className="water-eye-btn"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </Button>
                        </div>
                        {fieldErrors.password && <small className="field-inline-error">{fieldErrors.password}</small>}
                      </div>

                      <div className="unified-login-options">
                        <label className="unified-remember-label">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                          />
                          <span>Remember me</span>
                        </label>
                        <Link to="/forgot-password" className="unified-forgot-link">
                          Forgot password?
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      {role === 'dealer' ? (
                        <>
                          <div className="water-field" data-field="businessName">
                            <label htmlFor="reg-biz-name">Business Name</label>
                            <div className="water-input-wrap">
                              <Building2 size={17} className="water-input-icon" />
                              <input
                                id="reg-biz-name"
                                name="organization"
                                type="text"
                                autoComplete="organization"
                                placeholder="e.g., Posikrot Water Traders"
                                value={businessName}
                                onChange={(e) => { setBusinessName(e.target.value); clearFieldError('businessName'); }}
                              />
                            </div>
                            {fieldErrors.businessName && <small className="field-inline-error">{fieldErrors.businessName}</small>}
                          </div>

                          <div className="water-field" data-field="contactName">
                            <label htmlFor="reg-contact-name">Contact Name</label>
                            <div className="water-input-wrap">
                              <UserIcon size={17} className="water-input-icon" />
                              <input
                                id="reg-contact-name"
                                name="name"
                                type="text"
                                autoComplete="name"
                                placeholder="Full name of owner/contact"
                                value={contactName}
                                onChange={(e) => { setContactName(e.target.value); clearFieldError('contactName'); }}
                              />
                            </div>
                            {fieldErrors.contactName && <small className="field-inline-error">{fieldErrors.contactName}</small>}
                          </div>
                        </>
                      ) : (
                        <div className="water-field" data-field="name">
                          <label htmlFor={`reg-name-${role}`}>Full Name</label>
                          <div className="water-input-wrap">
                            <UserIcon size={17} className="water-input-icon" />
                            <input
                              id={`reg-name-${role}`}
                              name="name"
                              type="text"
                              autoComplete="name"
                              placeholder="Enter your full name"
                              value={name}
                              onChange={(e) => { setName(e.target.value); clearFieldError('name'); }}
                            />
                          </div>
                          {fieldErrors.name && <small className="field-inline-error">{fieldErrors.name}</small>}
                        </div>
                      )}

                      <div className="water-field" data-field="phone">
                        <label htmlFor={`reg-mobile-${role}`}>Mobile Number</label>
                        <div className="water-input-wrap">
                          <Phone size={17} className="water-input-icon" />
                          <input
                            id={`reg-mobile-${role}`}
                            name="tel"
                            type="tel"
                            autoComplete="tel"
                            placeholder="10-digit mobile number"
                            value={mobile}
                            onChange={(e) => { setMobile(e.target.value); clearFieldError('phone'); }}
                          />
                        </div>
                        {fieldErrors.phone && <small className="field-inline-error">{fieldErrors.phone}</small>}
                      </div>

                      <div className="water-field" data-field="email">
                        <label htmlFor={`reg-email-${role}`}>Email Address</label>
                        <div className="water-input-wrap">
                          <Mail size={17} className="water-input-icon" />
                          <input
                            id={`reg-email-${role}`}
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); clearFieldError('email'); }}
                          />
                        </div>
                        {fieldErrors.email && <small className="field-inline-error">{fieldErrors.email}</small>}
                      </div>

                      {(role === 'dealer' || role === 'partner') && (
                        <div className="water-field" data-field={role === 'dealer' ? 'businessAddress' : 'homeAddress'}>
                          <label htmlFor={`reg-addr-${role}`}>
                            {role === 'dealer' ? 'Business Address' : 'Home Address'}
                          </label>
                          <div className="water-input-wrap">
                            <MapPin size={17} className="water-input-icon" />
                            <input
                              ref={addrInputRef}
                              id={`reg-addr-${role}`}
                              name="street-address"
                              type="text"
                              autoComplete="street-address"
                              placeholder={role === 'dealer' ? 'Shop / godown address (min 10 chars)' : 'Your home address (min 10 chars)'}
                              value={address}
                              onChange={(e) => {
                                setAddress(e.target.value);
                                clearFieldError(role === 'dealer' ? 'businessAddress' : 'homeAddress');
                                if (e.target.value.trim().length >= 10) setLocFallbackHint('');
                              }}
                            />
                          </div>
                          {(fieldErrors.homeAddress || fieldErrors.businessAddress) && (
                            <small className="field-inline-error">
                              {role === 'dealer' ? fieldErrors.businessAddress : fieldErrors.homeAddress}
                            </small>
                          )}
                          {locFallbackHint && (
                            <small className="unified-loc-hint" role="status">{locFallbackHint}</small>
                          )}
                          <div style={{ marginTop: '6px' }}>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={handleCaptureLocation}
                              loading={locLoading}
                              leftIcon={<MapPin size={14} />}
                            >
                              {homeLat !== undefined && homeLng !== undefined
                                ? 'Location pinned ✓'
                                : 'Use my current location'}
                            </Button>
                          </div>
                        </div>
                      )}

                      {role === 'dealer' && (
                        <div className="water-field">
                          <label htmlFor="reg-gstin">GSTIN (Optional)</label>
                          <div className="water-input-wrap">
                            <FileText size={17} className="water-input-icon" />
                            <input
                              id="reg-gstin"
                              name="gstin"
                              type="text"
                              autoComplete="off"
                              placeholder="15-character GSTIN (optional)"
                              value={gstin}
                              onChange={(e) => setGstin(e.target.value)}
                            />
                          </div>
                        </div>
                      )}

                      <div className="water-field" data-field="password">
                        <label htmlFor={`reg-pw-${role}`}>Password (min 8 chars)</label>
                        <div className="water-input-wrap">
                          <Lock size={17} className="water-input-icon" />
                          <input
                            id={`reg-pw-${role}`}
                            name="new-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="Create a strong password"
                            value={password}
                            onChange={(e) => { setPassword(e.target.value); clearFieldError('password'); }}
                          />
                          <Button
                            variant="icon"
                            size="sm"
                            className="water-eye-btn"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </Button>
                        </div>
                        {fieldErrors.password && <small className="field-inline-error">{fieldErrors.password}</small>}
                        {password && (
                          <div className="password-strength-bar">
                            <div className="strength-track">
                              <div
                                className="strength-fill"
                                style={{ width: `${(pwStrength.score / 4) * 100}%`, backgroundColor: pwStrength.color }}
                              />
                            </div>
                            <span style={{ color: pwStrength.color }}>{pwStrength.label}</span>
                          </div>
                        )}
                      </div>

                      {(role === 'customer' || role === 'partner') && (
                        <div className="water-field" data-field="confirmPassword">
                          <label htmlFor="reg-confirm-pw">Confirm Password</label>
                          <div className="water-input-wrap">
                            <Lock size={17} className="water-input-icon" />
                            <input
                              id="reg-confirm-pw"
                              name="confirm-password"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              placeholder="Re-enter password"
                              value={confirmPassword}
                              onChange={(e) => { setConfirmPassword(e.target.value); clearFieldError('confirmPassword'); }}
                            />
                          </div>
                          {(fieldErrors.confirmPassword || (confirmPassword && confirmPassword !== password)) && (
                            <small className="field-inline-error">
                              {fieldErrors.confirmPassword || 'Passwords do not match'}
                            </small>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {validationSummary && (
                    <div className="unified-validation-summary" role="status">
                      <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{validationSummary}</span>
                    </div>
                  )}

                  <SwipeToLogin
                    label={mode === 'login' ? 'Swipe to log in' : 'Swipe to sign up'}
                    loadingLabel={mode === 'login' ? 'Signing in…' : 'Creating account…'}
                    fallbackLabel={mode === 'login' ? 'Trouble swiping? Tap here to log in' : 'Trouble swiping? Tap here to sign up'}
                    loading={loading}
                    errorTrigger={errorTrigger}
                    onSubmit={() => handleSubmit()}
                  />
                </form>

                {/* Google Button: Customer tab only */}
                {role === 'customer' && (
                  <div className="unified-google-wrap">
                    <Button
                      variant="secondary"
                      fullWidth
                      className="google-oauth-btn"
                      leftIcon={<GoogleLogo />}
                      onClick={() => {
                        if (isGoogleAuthEnabled) {
                          window.location.href = getGoogleOAuthStartUrl('customer');
                        } else {
                          onNotify?.('Google sign-in is coming soon', 'info');
                        }
                      }}
                    >
                      {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
                    </Button>
                  </div>
                )}
                </div>
              </>
            )}
          </section>

          {/* BOTTOM ROLE TABS: Delivery Partner | Owner */}
          <div className="unified-role-pair unified-role-pair--bottom" role="tablist" aria-label="Operations Portals">
            <Button
              role="tab"
              aria-selected={role === 'partner'}
              variant={role === 'partner' ? 'primary' : 'ghost'}
              className={`unified-role-tab ${role === 'partner' ? 'is-active' : ''}`}
              onClick={() => handleSelectRole('partner')}
              leftIcon={<Truck size={16} />}
            >
              Delivery Partner
            </Button>
            <Button
              role="tab"
              aria-selected={role === 'admin'}
              variant={role === 'admin' ? 'primary' : 'ghost'}
              className={`unified-role-tab ${role === 'admin' ? 'is-active' : ''}`}
              onClick={() => handleSelectRole('admin')}
              leftIcon={<ShieldCheck size={16} />}
            >
              Owner
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
