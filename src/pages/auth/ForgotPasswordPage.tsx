import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Mail, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import WaterAuthShell from '../../components/auth/WaterAuthShell';
import { apiAuth } from '../../services/api';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || loading) return;
    setLoading(true);
    try {
      await apiAuth.forgotPassword(identifier.trim());
    } catch {
      // Enumeration-safe generic message shown regardless
    } finally {
      setLoading(false);
      setSubmittedMsg('If an account exists, we sent a password reset link.');
    }
  };

  return (
    <WaterAuthShell
      roleTheme="customer"
      title="Forgot password?"
      subtitle="Enter your email or mobile number and we'll send reset instructions."
      backTo="/login"
      backLabel="Back to login"
    >
      {submittedMsg ? (
        <div className="water-auth-success">
          <CheckCircle2 size={28} />
          <p>{submittedMsg}</p>
          <Link to="/login" className="water-primary-btn">
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="water-auth-form">
          <div className="water-field">
            <label htmlFor="forgot-identifier">Email or Mobile Number</label>
            <div className="water-input-wrap">
              <Mail size={18} className="water-input-icon" />
              <input
                id="forgot-identifier"
                type="text"
                placeholder="you@example.com or 9876543210"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="water-primary-btn" disabled={!identifier.trim() || loading}>
            {loading ? (
              <>
                <Loader2 size={18} className="spin-icon" />
                <span>Sending link…</span>
              </>
            ) : (
              <>
                <span>Send Reset Link</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      )}
    </WaterAuthShell>
  );
}
