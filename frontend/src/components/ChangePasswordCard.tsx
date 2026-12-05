import { useState, type FormEvent } from 'react';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { apiAuth, type AuthRoleKey } from '../services/api';
import { evaluatePasswordStrength } from './auth/WaterAuthShell';
import type { NotificationType } from '../types';

interface ChangePasswordCardProps {
  role: AuthRoleKey;
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function ChangePasswordCard({ role, onNotify }: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const strength = evaluatePasswordStrength(newPassword);
  const isValid =
    currentPassword.length >= 1 && newPassword.length >= 8 && newPassword === confirmPassword;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || loading) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await apiAuth.changePassword(role, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg('Password changed successfully.');
      onNotify?.('Password updated successfully!', 'success');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="portal-card glass change-password-card">
      <div className="card-header-inline">
        <Lock size={18} />
        <h3>Change Password</h3>
      </div>

      {errorMsg && (
        <div className="water-auth-error" role="alert">
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="water-auth-success-inline" role="status">
          <CheckCircle2 size={15} />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="change-password-form">
        <div className="water-field">
          <label htmlFor={`cur-pw-${role}`}>Current Password</label>
          <div className="water-input-wrap">
            <input
              id={`cur-pw-${role}`}
              type={showPw ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              required
            />
            <button
              type="button"
              className="water-eye-btn"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
            >
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="water-field">
          <label htmlFor={`new-pw-${role}`}>New Password (min 8 chars)</label>
          <div className="water-input-wrap">
            <input
              id={`new-pw-${role}`}
              type={showPw ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Create a strong password"
              required
            />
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
          <label htmlFor={`conf-pw-${role}`}>Confirm New Password</label>
          <div className="water-input-wrap">
            <input
              id={`conf-pw-${role}`}
              type={showPw ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
            />
          </div>
          {confirmPassword && confirmPassword !== newPassword && (
            <small className="field-inline-error">Passwords do not match</small>
          )}
        </div>

        <button type="submit" className="btn-primary-action" disabled={!isValid || loading}>
          {loading ? (
            <>
              <Loader2 size={16} className="spin-icon" />
              <span>Updating…</span>
            </>
          ) : (
            <span>Update Password</span>
          )}
        </button>
      </form>
    </section>
  );
}
