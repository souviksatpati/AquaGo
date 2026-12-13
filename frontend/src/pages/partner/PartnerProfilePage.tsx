// ═══════════════════════════════════════════
//  AquaGo – Delivery Partner Profile Page
// ═══════════════════════════════════════════

import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User, LogOut, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiPartner } from '../../services/api';
import ChangePasswordCard from '../../components/ChangePasswordCard';
import { Button } from '../../components/ui';
import type { NotificationType } from '../../types';

interface PartnerProfilePageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function PartnerProfilePage({ onNotify }: PartnerProfilePageProps) {
  const { partner, refreshSessions, logoutPartner } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const needsCompletion =
    searchParams.get('complete') === '1' || !partner?.phone || !(partner?.homeAddress || partner?.address);

  const [name, setName] = useState(partner?.name || '');
  const [phone, setPhone] = useState(partner?.phone || '');
  const [homeAddress, setHomeAddress] = useState(partner?.homeAddress || partner?.address || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiPartner
      .getProfile()
      .then((res) => {
        if (res.partner) {
          setName(res.partner.name || '');
          setPhone(res.partner.phone || '');
          setHomeAddress(res.partner.homeAddress || res.partner.address || '');
        }
      })
      .catch(() => { });
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 10) {
      onNotify?.('Name and a 10-digit mobile number are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiPartner.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: homeAddress.trim(),
        homeAddress: homeAddress.trim(),
      });
      refreshSessions();
      onNotify?.('Partner profile updated.', 'success');
      if (needsCompletion) {
        navigate('/partner');
      }
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logoutPartner();
    navigate('/login/partner');
  };

  const statusText = String(partner?.status || 'pending').toUpperCase();

  return (
    <div className="partner-page-wrap">
      <div className="portal-card glass">
        <div className="portal-card-head-between">
          <div className="portal-card-head">
            <User size={20} className="text-sky-500" />
            <h2>Partner Profile</h2>
          </div>
          <span className={`order-status-pill status-${statusText.toLowerCase()}`}>
            <ShieldCheck size={13} /> {statusText}
          </span>
        </div>

        {needsCompletion && (
          <div className="unsaved-warning-bar" style={{ marginTop: '0.75rem' }}>
            <AlertCircle size={16} />
            <span>
              Please complete your mobile number and home address to finish your Delivery Partner registration.
            </span>
          </div>
        )}

        <form onSubmit={handleSave} className="portal-form-stack" style={{ marginTop: '1rem' }}>
          <div className="form-group">
            <label htmlFor="p-name">Full Name</label>
            <input
              id="p-name"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="p-phone">Mobile Number</label>
            <input
              id="p-phone"
              type="tel"
              className="form-input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="p-addr">Home Address</label>
            <input
              id="p-addr"
              type="text"
              className="form-input"
              value={homeAddress}
              onChange={(e) => setHomeAddress(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Email</label>
            <input type="email" className="form-input" value={partner?.email || ''} disabled />
          </div>

          <div className="p-profile-actions">
            <Button type="submit" variant="primary" loading={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
            <Button variant="danger" onClick={handleLogout} leftIcon={<LogOut size={16} />}>
              Logout
            </Button>
          </div>
        </form>
      </div>

      <div style={{ marginTop: '1.25rem' }}>
        <ChangePasswordCard role="partner" onNotify={onNotify} />
      </div>
    </div>
  );
}
