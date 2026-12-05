import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone, MapPin, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import WaterAuthShell, { evaluatePasswordStrength } from '../../components/auth/WaterAuthShell';
import SwipeToLogin from '../../components/auth/SwipeToLogin';
import { isGoogleAuthEnabled, getGoogleOAuthStartUrl } from '../../auth/googleAuth';
import type { NotificationType } from '../../types';

interface PartnerLoginPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
  defaultMode?: 'login' | 'register';
}

export default function PartnerLoginPage({ onNotify, defaultMode = 'login' }: PartnerLoginPageProps) {
  const { partner, loginPartner, registerPartner } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [homeAddress, setHomeAddress] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepMeSignedIn, setKeepMeSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorTrigger, setErrorTrigger] = useState(0);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    if (partner) {
      navigate('/partner', { replace: true });
    }
  }, [partner, navigate]);

  const strength = evaluatePasswordStrength(password);

  const isFormValid =
    mode === 'login'
      ? emailOrPhone.trim().length >= 3 && password.length >= 1
      : name.trim().length >= 2 &&
      phone.replace(/\D/g, '').length >= 10 &&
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
        const user = await loginPartner(emailOrPhone.trim(), password, keepMeSignedIn);
        onNotify?.(`Welcome back, ${user.name}!`, 'success');
      } else {
        await registerPartner({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          homeAddress: homeAddress.trim(),
          password,
          keepMeSignedIn,
        });
        onNotify?.('Partner application submitted! Waiting for owner approval.', 'info');
      }
      navigate('/partner', { replace: true });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed');
      setErrorTrigger((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <WaterAuthShell
      roleTheme="partner"
      badge="Delivery Partner"
      title={mode === 'login' ? 'Partner Sign In' : 'Join Delivery Fleet'}
      subtitle={
        mode === 'login'
          ? 'Sign in to view your assigned deliveries and routes.'
          : 'Register as a delivery partner to deliver pure water.'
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
              <label htmlFor="part-identifier">Email or Mobile</label>
              <div className="water-input-wrap">
                <Mail size={18} className="water-input-icon" />
                <input
                  id="part-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="partner@aquago.in or mobile"
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <div className="water-label-row">
                <label htmlFor="part-password">Password</label>
                <Link to="/forgot-password" className="water-text-link">
                  Forgot password?
                </Link>
              </div>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="part-password"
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
              <label htmlFor="part-reg-name">Full Name</label>
              <div className="water-input-wrap">
                <User size={18} className="water-input-icon" />
                <input
                  id="part-reg-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="part-reg-phone">Mobile Number</label>
              <div className="water-input-wrap">
                <Phone size={18} className="water-input-icon" />
                <input
                  id="part-reg-phone"
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="part-reg-email">Email Address</label>
              <div className="water-input-wrap">
                <Mail size={18} className="water-input-icon" />
                <input
                  id="part-reg-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="part-reg-addr">Home / Base Area</label>
              <div className="water-input-wrap">
                <MapPin size={18} className="water-input-icon" />
                <input
                  id="part-reg-addr"
                  type="text"
                  placeholder="e.g. Station Road, Bankura"
                  value={homeAddress}
                  onChange={(e) => setHomeAddress(e.target.value)}
                />
              </div>
            </div>

            <div className="water-field">
              <label htmlFor="part-reg-password">Password (min 8 characters)</label>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="part-reg-password"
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
              <label htmlFor="part-reg-confirm">Confirm Password</label>
              <div className="water-input-wrap">
                <Lock size={18} className="water-input-icon" />
                <input
                  id="part-reg-confirm"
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
          label={mode === 'login' ? 'Swipe to log in' : 'Swipe to apply'}
          loadingLabel={mode === 'login' ? 'Signing in…' : 'Submitting…'}
          disabled={!isFormValid}
          disabledHint={mode === 'login' ? 'Enter email/mobile & password' : 'Complete all required fields'}
          loading={loading}
          errorTrigger={errorTrigger}
          onSubmit={handleSubmit}
        />

        {isGoogleAuthEnabled && (
          <a href={getGoogleOAuthStartUrl('partner')} className="water-google-btn">
            <span>Continue with Google</span>
          </a>
        )}
      </form>

      <div className="water-auth-switch">
        {mode === 'login' ? (
          <>
            Want to join our fleet?{' '}
            <button type="button" className="water-switch-btn" onClick={() => { setErrorMsg(''); setMode('register'); }}>
              Apply as Partner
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
