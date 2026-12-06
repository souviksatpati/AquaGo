import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone, Building2, MapPin, FileText, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import WaterAuthShell, { evaluatePasswordStrength } from '../../components/auth/WaterAuthShell';
import SwipeToLogin from '../../components/auth/SwipeToLogin';
import type { NotificationType } from '../../types';

interface DealerLoginPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
  defaultMode?: 'login' | 'register';
}

export default function DealerLoginPage({ onNotify, defaultMode = 'login' }: DealerLoginPageProps) {
  const { dealer, loginDealer, registerDealer } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/dealer';

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepMeSignedIn, setKeepMeSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorTrigger, setErrorTrigger] = useState(0);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    if (dealer) {
      navigate(redirectTarget, { replace: true });
    }
  }, [dealer, navigate, redirectTarget]);

  const strength = evaluatePasswordStrength(password);

  const isFormValid =
    mode === 'login'
      ? emailOrPhone.trim().length >= 3 && password.length >= 1
      : businessName.trim().length >= 2 &&
        contactName.trim().length >= 2 &&
        mobile.replace(/\D/g, '').length >= 10 &&
        email.includes('@') &&
        businessAddress.trim().length >= 5 &&
        password.length >= 8 &&
        password === confirmPassword;

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!isFormValid || loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await loginDealer(emailOrPhone.trim(), password, keepMeSignedIn);
        onNotify?.(`Welcome back, ${user.businessName}!`, 'success');
      } else {
        await registerDealer({
          businessName: businessName.trim(),
          contactName: contactName.trim(),
          mobile: mobile.trim(),
          email: email.trim().toLowerCase(),
          businessAddress: businessAddress.trim(),
          gstin: gstin.trim() || undefined,
          password,
          keepMeSignedIn,
        });
        onNotify?.('Dealer application submitted! Waiting for owner approval.', 'info');
      }
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Dealer authentication failed');
      setErrorTrigger((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <WaterAuthShell
      roleTheme="dealer"
      badge="Dealer Wholesale"
      title={mode === 'login' ? 'Dealer Sign In' : 'Dealer Registration'}
      subtitle={
        mode === 'login'
          ? 'Sign in to place bulk wholesale water orders.'
          : 'Apply for wholesale dealer pricing and bulk deliveries.'
      }
    >
      {errorMsg && (
        <div className="water-auth-error" role="alert">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="water-auth-form" noValidate>
        {mode === 'login' ? (
          <>
            <div className="water-field">
              <label htmlFor="dealer-identifier">Email or Mobile</label>
              <div className="water-input-wrap">
                <Mail size={18} className="water-input-icon" />
                <input
                  id="dealer-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="dealer@business.com or mobile"
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <div className="water-label-row">
                <label htmlFor="dealer-password">Password</label>
                <Link to="/forgot-password" className="water-text-link">
                  Forgot password?
                </Link>
              </div>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="dealer-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit();
                  }}
                  required
                />
                <button
                  type="button"
                  className="water-eye-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="water-field">
              <label htmlFor="dealer-biz-name">Business Name</label>
              <div className="water-input-wrap">
                <Building2 size={18} className="water-input-icon" />
                <input
                  id="dealer-biz-name"
                  type="text"
                  placeholder="e.g. Bankura Aqua Depot"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="dealer-contact-name">Contact Name</label>
              <div className="water-input-wrap">
                <User size={18} className="water-input-icon" />
                <input
                  id="dealer-contact-name"
                  type="text"
                  placeholder="Authorized person name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="dealer-mobile">Mobile Number</label>
              <div className="water-input-wrap">
                <Phone size={18} className="water-input-icon" />
                <input
                  id="dealer-mobile"
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="dealer-email">Business Email</label>
              <div className="water-input-wrap">
                <Mail size={18} className="water-input-icon" />
                <input
                  id="dealer-email"
                  type="email"
                  placeholder="dealer@business.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="dealer-address">Business Address</label>
              <div className="water-input-wrap">
                <MapPin size={18} className="water-input-icon" />
                <input
                  id="dealer-address"
                  type="text"
                  placeholder="Shop/Warehouse address, city, pincode"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="dealer-gstin">GSTIN (Optional)</label>
              <div className="water-input-wrap">
                <FileText size={18} className="water-input-icon" />
                <input
                  id="dealer-gstin"
                  type="text"
                  placeholder="Optional 15-digit GSTIN"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="dealer-reg-password">Password (min 8 characters)</label>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="dealer-reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="water-eye-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {password && (
                <div className="password-strength-bar">
                  <div className="strength-track">
                    <div
                      className="strength-fill"
                      style={{ width: `${(strength.score / 4) * 100}%`, backgroundColor: strength.color }}
                    />
                  </div>
                  <span style={{ color: strength.color }}>{strength.label}</span>
                </div>
              )}
            </div>

            <div className="water-field">
              <label htmlFor="dealer-reg-confirm">Confirm Password</label>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="dealer-reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit();
                  }}
                  required
                />
              </div>
              {confirmPassword && confirmPassword !== password && (
                <small className="field-inline-error">Passwords do not match</small>
              )}
            </div>
          </>
        )}

        <label className="water-checkbox">
          <input
            type="checkbox"
            checked={keepMeSignedIn}
            onChange={(e) => setKeepMeSignedIn(e.target.checked)}
          />
          <span>Keep me signed in</span>
        </label>

        <SwipeToLogin
          label={mode === 'login' ? 'Swipe to log in' : 'Swipe to apply as dealer'}
          loadingLabel={mode === 'login' ? 'Signing in…' : 'Submitting application…'}
          disabled={!isFormValid}
          disabledHint={
            mode === 'login' ? 'Enter email/mobile & password' : 'Fill business details & 8+ char password'
          }
          loading={loading}
          errorTrigger={errorTrigger}
          onSubmit={handleSubmit}
        />
      </form>

      <div className="water-auth-switch">
        {mode === 'login' ? (
          <>
            New wholesale partner?{' '}
            <button type="button" className="water-switch-btn" onClick={() => { setErrorMsg(''); setMode('register'); }}>
              Create dealer account
            </button>
          </>
        ) : (
          <>
            Already registered?{' '}
            <button type="button" className="water-switch-btn" onClick={() => { setErrorMsg(''); setMode('login'); }}>
              Log in
            </button>
          </>
        )}
      </div>
    </WaterAuthShell>
  );
}
