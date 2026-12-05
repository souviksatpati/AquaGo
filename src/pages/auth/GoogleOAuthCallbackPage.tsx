// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Google OAuth 2.0 Callback Completion Page
// ═══════════════════════════════════════════════════════════════════

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiAuth, saveSession, clearSession } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function GoogleOAuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSessions } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    const role = searchParams.get('role') === 'partner' ? 'partner' : 'customer';
    const token = searchParams.get('token');
    const needsProfile = searchParams.get('needsProfile') === '1';

    if (!token) {
      setError('Missing authentication token.');
      navigate(`/login/${role}?oauthError=${encodeURIComponent('Google sign-in failed')}`, {
        replace: true,
      });
      return;
    }

    // Store token temporarily so apiAuth.getMe can fetch the full user profile
    saveSession(role, { token, user: {} as any });

    apiAuth
      .getMe(role)
      .then((res) => {
        saveSession(role, { token, user: res.user });
        refreshSessions();

        if (role === 'partner') {
          navigate(needsProfile ? '/partner/profile?complete=1' : '/partner', { replace: true });
        } else {
          navigate('/portal', { replace: true });
        }
      })
      .catch((err: any) => {
        clearSession(role);
        setError(err?.message || 'Failed to finalize Google login.');
        navigate(
          `/login/${role}?oauthError=${encodeURIComponent(err?.message || 'Google login failed')}`,
          { replace: true }
        );
      });
  }, [searchParams, navigate, refreshSessions]);

  return (
    <div className="portal-loading-state" style={{ minHeight: '70vh' }}>
      <div className="spin-ring" />
      <p>{error || 'Completing Google sign-in…'}</p>
    </div>
  );
}
