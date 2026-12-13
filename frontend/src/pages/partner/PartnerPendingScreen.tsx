// ═══════════════════════════════════════════
//  AquaGo – Partner Pending / Blocked Screen
// ═══════════════════════════════════════════

import { useNavigate } from 'react-router-dom';
import { Clock, XCircle, AlertTriangle, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { APP_CONFIG } from '../../config';
import { Button } from '../../components/ui';
import type { NotificationType } from '../../types';

interface PartnerPendingScreenProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function PartnerPendingScreen({ onNotify }: PartnerPendingScreenProps) {
  const { partner, logoutPartner } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logoutPartner();
    onNotify?.('Logged out from partner session', 'info');
    navigate('/login/partner');
  };

  const status = String(partner?.status || 'pending').toLowerCase();
  const isDeactivated = partner?.isActive === false;

  return (
    <div className="portal-page-wrap">
      <div className="partner-status-card glass">
        {isDeactivated && status === 'approved' ? (
          <>
            <div className="status-icon-circle warn">
              <AlertTriangle size={36} />
            </div>
            <h2>Account Deactivated</h2>
            <p className="status-desc">
              Your delivery partner account has been deactivated by the owner. Please contact AquaGo support at{' '}
              <strong>{APP_CONFIG.supportPhone}</strong>.
            </p>
          </>
        ) : status === 'pending' ? (
          <>
            <div className="status-icon-circle pending">
              <Clock size={36} />
            </div>
            <h2>Waiting for owner approval</h2>
            <p className="status-desc">
              Welcome, <strong>{partner?.name || 'Partner'}</strong>! Your registration has been received.
              Once the owner approves your account, you can go online and start receiving delivery assignments.
            </p>
            <div className="status-info-box">
              <div>
                <span>Mobile:</span> <strong>{partner?.phone || '—'}</strong>
              </div>
              <div>
                <span>Home Address:</span> <strong>{partner?.homeAddress || partner?.address || '—'}</strong>
              </div>
              <div>
                <span>Submitted:</span>{' '}
                <strong>{new Date(partner?.appliedAt || Date.now()).toLocaleDateString('en-IN')}</strong>
              </div>
            </div>
          </>
        ) : status === 'rejected' ? (
          <>
            <div className="status-icon-circle danger">
              <XCircle size={36} />
            </div>
            <h2>Application Rejected</h2>
            <p className="status-desc">
              Your delivery partner application was not approved.
            </p>
            {partner?.rejectionReason && (
              <div className="rejection-reason-box">
                <strong>Reason:</strong>
                <p>{partner.rejectionReason}</p>
              </div>
            )}
            <p className="status-desc">
              Please contact AquaGo Operations at <strong>{APP_CONFIG.supportPhone}</strong> for details.
            </p>
          </>
        ) : (
          <>
            <div className="status-icon-circle warn">
              <AlertTriangle size={36} />
            </div>
            <h2>Account Suspended</h2>
            <p className="status-desc">
              Your delivery partner account is currently suspended. Please contact the owner at{' '}
              <strong>{APP_CONFIG.supportPhone}</strong>.
            </p>
          </>
        )}

        <Button variant="secondary" onClick={handleLogout} style={{ marginTop: '1.25rem' }} leftIcon={<LogOut size={16} />}>
          Logout
        </Button>
      </div>
    </div>
  );
}
