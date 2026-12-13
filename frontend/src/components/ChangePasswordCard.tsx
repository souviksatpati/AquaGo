import { useState, type FormEvent } from 'react';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiAuth, type AuthRoleKey } from '../services/api';
import { evaluatePasswordStrength } from './auth/WaterAuthShell';
import { Button } from './ui';
import type { NotificationType } from '../types';

interface ChangePasswordCardProps {
  role: AuthRoleKey;
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function ChangePasswordCard({ role, onNotify }: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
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
              type={showCurrentPw ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
              required
            />
            <Button
              type="button"
              variant="icon"
              size="sm"
              className="water-eye-btn"
              onClick={() => setShowCurrentPw((s) => !s)}
              aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
            >
              {showCurrentPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </Button>
          </div>
        </div>

        <div className="water-field">
          <label htmlFor={`new-pw-${role}`}>New Password (min 8 chars)</label>
          <div className="water-input-wrap">
            <input
              id={`new-pw-${role}`}
              type={showNewPw ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Create a strong password"
              autoComplete="new-password"
              required
            />
            <Button
              type="button"
              variant="icon"
              size="sm"
              className="water-eye-btn"
              onClick={() => setShowNewPw((s) => !s)}
              aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
            >
              {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </Button>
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
              type={showConfirmPw ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              required
            />
            <Button
              type="button"
              variant="icon"
              size="sm"
              className="water-eye-btn"
              onClick={() => setShowConfirmPw((s) => !s)}
              aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirmPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </Button>
          </div>
          {confirmPassword && confirmPassword !== newPassword && (
            <small className="field-inline-error">Passwords do not match</small>
          )}
        </div>

        <Button type="submit" variant="primary" fullWidth loading={loading} disabled={!isValid}>
          {loading ? 'Updating…' : 'Update Password'}
        </Button>
      </form>
    </section>
  );
}
