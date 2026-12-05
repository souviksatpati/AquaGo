import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import WaterAuthShell from '../../components/auth/WaterAuthShell';
import SwipeToLogin from '../../components/auth/SwipeToLogin';
import type { NotificationType } from '../../types';

interface AdminLoginPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function AdminLoginPage({ onNotify }: AdminLoginPageProps) {
  const { admin, loginAdmin } = useAuth();
  const navigate = useNavigate();

  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepMeSignedIn, setKeepMeSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorTrigger, setErrorTrigger] = useState(0);

  useEffect(() => {
    if (admin) {
      navigate('/admin', { replace: true });
    }
  }, [admin, navigate]);

  const isFormValid = adminId.trim().length >= 2 && password.length >= 1;

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!isFormValid || loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      await loginAdmin(adminId.trim(), password, keepMeSignedIn);
      onNotify?.('Owner authentication successful', 'success');
      navigate('/admin', { replace: true });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Invalid credentials');
      setErrorTrigger((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <WaterAuthShell
      roleTheme="admin"
      badge="Owner Operations"
      title="Admin Sign In"
      subtitle="Authorized operations access for AquaGo owners."
    >
      {errorMsg && (
        <div className="water-auth-error" role="alert">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="water-auth-form" noValidate>
        <div className="water-field">
          <label htmlFor="admin-id">Admin ID</label>
          <div className="water-input-wrap">
            <ShieldCheck size={18} className="water-input-icon" />
            <input
              id="admin-id"
              type="text"
              autoComplete="username"
              placeholder="Enter Admin ID"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="water-field">
          <div className="water-label-row">
            <label htmlFor="admin-password">Password</label>
            <Link to="/forgot-password" className="water-text-link">
              Forgot password?
            </Link>
          </div>
          <div className="water-input-wrap">
            <Lock size={18} className="water-input-icon" />
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter password"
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

        <label className="water-checkbox">
          <input
            type="checkbox"
            checked={keepMeSignedIn}
            onChange={(e) => setKeepMeSignedIn(e.target.checked)}
          />
          <span>Keep me signed in</span>
        </label>

        <SwipeToLogin
          label="Swipe to log in"
          loadingLabel="Verifying…"
          disabled={!isFormValid}
          disabledHint="Enter Admin ID & password"
          loading={loading}
          errorTrigger={errorTrigger}
          onSubmit={handleSubmit}
        />
      </form>
    </WaterAuthShell>
  );
}
