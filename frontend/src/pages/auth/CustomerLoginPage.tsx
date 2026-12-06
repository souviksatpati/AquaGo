import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import WaterAuthShell, { evaluatePasswordStrength } from '../../components/auth/WaterAuthShell';
import SwipeToLogin from '../../components/auth/SwipeToLogin';
import { isGoogleAuthEnabled, getGoogleOAuthStartUrl } from '../../auth/googleAuth';
import type { NotificationType } from '../../types';

interface CustomerLoginPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
  defaultMode?: 'login' | 'register';
}

export default function CustomerLoginPage({ onNotify, defaultMode = 'login' }: CustomerLoginPageProps) {
  const { customer, loginCustomer, registerCustomer } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/portal';

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepMeSignedIn, setKeepMeSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorTrigger, setErrorTrigger] = useState(0);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    if (customer) {
      navigate(redirectTarget, { replace: true });
    }
  }, [customer, navigate, redirectTarget]);

  const strength = evaluatePasswordStrength(password);

  const isFormValid =
    mode === 'login'
      ? emailOrPhone.trim().length >= 3 && password.length >= 1
      : fullName.trim().length >= 2 &&
      mobile.replace(/\D/g, '').length >= 10 &&
      email.includes('@') &&
      password.length >= 8 &&
      password === confirmPassword;

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!isFormValid || loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await loginCustomer(emailOrPhone.trim(), password, keepMeSignedIn);
        onNotify?.(`Welcome back, ${user.name}!`, 'success');
      } else {
        const user = await registerCustomer({
          name: fullName.trim(),
          phone: mobile.trim(),
          email: email.trim().toLowerCase(),
          password,
          keepMeSignedIn,
        });
        onNotify?.(`Account created! Welcome, ${user.name}.`, 'success');
      }
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed');
      setErrorTrigger((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <WaterAuthShell
      roleTheme="customer"
      badge="Customer Portal"
      title={mode === 'login' ? 'Welcome back' : 'Create account'}
      subtitle={
        mode === 'login'
          ? 'Sign in to order fresh RO water jars to your door.'
          : 'Join AquaGo for fast doorstep water delivery.'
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
              <label htmlFor="cust-identifier">Email or Mobile</label>
              <div className="water-input-wrap">
                <Mail size={18} className="water-input-icon" />
                <input
                  id="cust-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="you@example.com or 9876543210"
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <div className="water-label-row">
                <label htmlFor="cust-password">Password</label>
                <Link to="/forgot-password" className="water-text-link">
                  Forgot password?
                </Link>
              </div>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="cust-password"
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
              <label htmlFor="cust-reg-name">Full Name</label>
              <div className="water-input-wrap">
                <User size={18} className="water-input-icon" />
                <input
                  id="cust-reg-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="cust-reg-mobile">Mobile Number</label>
              <div className="water-input-wrap">
                <Phone size={18} className="water-input-icon" />
                <input
                  id="cust-reg-mobile"
                  type="tel"
                  autoComplete="tel"
                  placeholder="10-digit mobile number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="cust-reg-email">Email Address</label>
              <div className="water-input-wrap">
                <Mail size={18} className="water-input-icon" />
                <input
                  id="cust-reg-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="cust-reg-password">Password (min 8 characters)</label>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="cust-reg-password"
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
              <label htmlFor="cust-reg-confirm">Confirm Password</label>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="cust-reg-confirm"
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
          label={mode === 'login' ? 'Swipe to log in' : 'Swipe to create account'}
          loadingLabel={mode === 'login' ? 'Signing in…' : 'Creating account…'}
          disabled={!isFormValid}
          disabledHint={
            mode === 'login' ? 'Enter email/mobile & password' : 'Complete all fields (min 8-char password)'
          }
          loading={loading}
          errorTrigger={errorTrigger}
          onSubmit={handleSubmit}
        />

        {isGoogleAuthEnabled && (
          <a href={getGoogleOAuthStartUrl('customer')} className="water-google-btn">
            <span>Continue with Google</span>
          </a>
        )}
      </form>

      <div className="water-auth-switch">
        {mode === 'login' ? (
          <>
            Don&apos;t have an account?{' '}
            <button type="button" className="water-switch-btn" onClick={() => { setErrorMsg(''); setMode('register'); }}>
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <button type="button" className="water-switch-btn" onClick={() => { setErrorMsg(''); setMode('login'); }}>
              Log in
            </button>
          </>
        )}
      </div>
    </WaterAuthShell>
  );
}
