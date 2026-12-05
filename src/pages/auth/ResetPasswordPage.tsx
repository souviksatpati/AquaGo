import { useState, type FormEvent } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import WaterAuthShell, { evaluatePasswordStrength } from '../../components/auth/WaterAuthShell';
import { apiAuth } from '../../services/api';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const strength = evaluatePasswordStrength(newPassword);
  const isValid = Boolean(token) && newPassword.length >= 8 && newPassword === confirmPassword;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      await apiAuth.resetPassword(token, newPassword);
      setDone(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <WaterAuthShell
      roleTheme="customer"
      title="Reset password"
      subtitle="Create a new strong password for your AquaGo account."
      backTo="/login"
      backLabel="Back to login"
    >
      {!token ? (
        <div className="water-auth-error" role="alert">
          <AlertCircle size={16} />
          <span>Missing password reset token. Please request a new reset link.</span>
        </div>
      ) : done ? (
        <div className="water-auth-success">
          <CheckCircle2 size={28} />
          <p>Password updated successfully! Redirecting to login…</p>
          <Link to="/login" className="water-primary-btn">
            Sign In Now
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="water-auth-form">
          {errorMsg && (
            <div className="water-auth-error" role="alert">
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="water-field">
            <label htmlFor="reset-new-pw">New Password (min 8 characters)</label>
            <div className="water-input-wrap">
              <Lock size={18} className="water-input-icon" />
              <input
                id="reset-new-pw"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
            {newPassword && (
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
            <label htmlFor="reset-confirm-pw">Confirm New Password</label>
            <div className="water-input-wrap">
              <Lock size={18} className="water-input-icon" />
              <input
                id="reset-confirm-pw"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="water-primary-btn" disabled={!isValid || loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="spin-icon" />
                <span>Updating…</span>
              </>
            ) : (
              <>
                <span>Reset Password</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      )}
    </WaterAuthShell>
  );
}
