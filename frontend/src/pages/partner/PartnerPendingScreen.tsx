// ═══════════════════════════════════════════
//  AquaGo – Partner Pending / Blocked Screen
// ═══════════════════════════════════════════

import { useState, useEffect, useRef, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, XCircle, AlertTriangle, LogOut, MapPin, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiPartner } from '../../services/api';
import { APP_CONFIG } from '../../config';
import { Button } from '../../components/ui';
import type { NotificationType } from '../../types';

interface PartnerPendingScreenProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function PartnerPendingScreen({ onNotify }: PartnerPendingScreenProps) {
  const { partner, logoutPartner, updatePartnerSession } = useAuth();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(partner?.name || '');
  const [phone, setPhone] = useState(partner?.phone || '');
  const [homeAddress, setHomeAddress] = useState(partner?.homeAddress || partner?.address || '');
  const [homeLat, setHomeLat] = useState<number | undefined>(partner?.homeLat);
  const [homeLng, setHomeLng] = useState<number | undefined>(partner?.homeLng);
  const [locLoading, setLocLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const statusRef = useRef(partner?.status);
  const activeRef = useRef(partner?.isActive);
  const reasonRef = useRef(partner?.rejectionReason);
  statusRef.current = partner?.status;
  activeRef.current = partner?.isActive;
  reasonRef.current = partner?.rejectionReason;

  // Immediately check live status on mount + poll every 10s for owner approval/rejection
  useEffect(() => {
    let active = true;
    const pollStatus = async () => {
      try {
        const res = await apiPartner.getProfile();
        if (active && res?.partner) {
          const next = res.partner;
          const changed =
            String(next.status).toLowerCase() !== String(statusRef.current).toLowerCase() ||
            next.isActive !== activeRef.current ||
            next.rejectionReason !== reasonRef.current;
          if (changed) {
            updatePartnerSession(next);
            if (String(next.status).toLowerCase() === 'approved' && next.isActive !== false) {
              onNotify?.('Your delivery partner application was approved!', 'success');
            }
          }
        }
      } catch {
        // ignore transient poll error
      }
    };
    pollStatus();
    const timer = setInterval(pollStatus, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updatePartnerSession]);

  const handleLogout = async () => {
    await logoutPartner();
    onNotify?.('Logged out from partner session', 'info');
    navigate('/login?role=partner');
  };

  const handleCaptureLocation = () => {
    if (!navigator.geolocation) {
      onNotify?.('Location is not supported by your browser.', 'warning');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHomeLat(pos.coords.latitude);
        setHomeLng(pos.coords.longitude);
        setLocLoading(false);
        onNotify?.('Location captured!', 'success');
      },
      () => {
        setLocLoading(false);
        onNotify?.('Could not capture location. You can still submit your address.', 'warning');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleReapply = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiPartner.reapply({
        name: name.trim(),
        phone: phone.trim(),
        homeAddress: homeAddress.trim(),
        homeLat,
        homeLng,
      });
      if (res?.partner) {
        updatePartnerSession(res.partner);
      }
      setEditing(false);
      onNotify?.('Application re-submitted for owner approval!', 'success');
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not re-submit application.', 'error');
    } finally {
      setSubmitting(false);
    }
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

            {!editing ? (
              <Button
                variant="primary"
                onClick={() => setEditing(true)}
                style={{ marginTop: '1rem' }}
                leftIcon={<RefreshCw size={16} />}
              >
                Edit Details &amp; Re-apply
              </Button>
            ) : (
              <form onSubmit={handleReapply} style={{ marginTop: '1rem', textAlign: 'left', display: 'grid', gap: '12px' }}>
                <div>
                  <label htmlFor="reapply-name">Full Name</label>
                  <input
                    id="reapply-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    minLength={2}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reapply-phone">Mobile Number</label>
                  <input
                    id="reapply-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    minLength={10}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reapply-addr">Home Address</label>
                  <input
                    id="reapply-addr"
                    type="text"
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    minLength={4}
                    required
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleCaptureLocation}
                    loading={locLoading}
                    leftIcon={<MapPin size={14} />}
                    style={{ marginTop: '8px' }}
                  >
                    {homeLat && homeLng ? 'Location Pinned ✓' : 'Use my current location'}
                  </Button>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Button type="submit" variant="primary" loading={submitting}>
                    Submit Re-application
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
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
