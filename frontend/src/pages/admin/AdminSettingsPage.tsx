// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Site Settings (Clean Card Form + Password Change)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, type FormEvent } from 'react';
import {
  Building2,
  Phone,
  MapPin,
  Sliders,
  Lock,
  Plus,
  X,
  Save,
  AlertCircle,
} from 'lucide-react';
import { apiAdmin } from '../../services/api';
import { Button } from '../../components/ui';
import type { NotificationType } from '../../types';

interface AdminSettingsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function AdminSettingsPage({ onNotify }: AdminSettingsPageProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Business
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [businessHoursText, setBusinessHoursText] = useState('');

  // Contact & Social (email optional!)
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [instagram, setInstagram] = useState('');
  const [facebook, setFacebook] = useState('');

  // Delivery Zones
  const [deliveryZones, setDeliveryZones] = useState<string[]>([]);
  const [newZone, setNewZone] = useState('');

  // Operations
  const [maxActiveOrdersPerPartner, setMaxActiveOrdersPerPartner] = useState(3);
  const [autoApproveDealers, setAutoApproveDealers] = useState(false);

  // Owner Account Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    apiAdmin
      .getSettings()
      .then((res) => {
        const s = res.settings;
        if (s) {
          setBusinessName(s.businessName || '');
          setPhone(s.phone || '');
          setAddress(s.address || '');
          setBusinessHoursText(s.businessHoursText || '');
          setEmail(s.email || '');
          setWhatsapp(s.socialLinks?.whatsapp || '');
          setInstagram(s.socialLinks?.instagram || '');
          setFacebook(s.socialLinks?.facebook || '');
          setDeliveryZones(Array.isArray(s.deliveryZones) ? s.deliveryZones : []);
          setMaxActiveOrdersPerPartner(s.maxActiveOrdersPerPartner ?? 3);
          setAutoApproveDealers(Boolean((s as any).autoApproveDealers));
        }
      })
      .catch((err) => onNotify?.(err.message || 'Failed to load settings.', 'error'))
      .finally(() => setLoading(false));
  }, [onNotify]);

  // Warn on browser unload if unsaved changes exist
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const markDirty = () => setIsDirty(true);

  const handleAddZone = () => {
    const trimmed = newZone.trim();
    if (!trimmed) return;
    if (deliveryZones.some((z) => z.toLowerCase() === trimmed.toLowerCase())) {
      onNotify?.('Zone already exists.', 'warning');
      return;
    }
    setDeliveryZones((prev) => [...prev, trimmed]);
    setNewZone('');
    markDirty();
  };

  const handleRemoveZone = (zone: string) => {
    setDeliveryZones((prev) => prev.filter((z) => z !== zone));
    markDirty();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || !phone.trim() || !address.trim()) {
      onNotify?.('Business name, phone, and address are required.', 'error');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      onNotify?.('Please enter a valid email address or leave it empty.', 'error');
      return;
    }

    setSaving(true);
    try {
      await apiAdmin.updateSettings({
        businessName: businessName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        businessHoursText: businessHoursText.trim(),
        email: email.trim() || null,
        deliveryZones,
        maxActiveOrdersPerPartner: Math.max(1, Number(maxActiveOrdersPerPartner)),
        autoApproveDealers,
        socialLinks: {
          whatsapp: whatsapp.trim(),
          instagram: instagram.trim(),
          facebook: facebook.trim(),
        },
      });
      setIsDirty(false);
      onNotify?.('Site settings saved! Landing page updated.', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 6) {
      onNotify?.('Current password and a new password (min 6 chars) are required.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify?.('New passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await apiAdmin.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify?.('Owner password updated successfully.', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Password update failed.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="portal-page-wrap">
        <div className="skeleton-list">
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      </div>
    );
  }

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header-between">
        <div>
          <h1>Site Settings</h1>
          <p className="portal-page-subtitle">
            Changes sync directly to the public website, customer checkout, and partner assignment rules.
          </p>
        </div>
      </div>

      {isDirty && (
        <div className="unsaved-warning-bar" role="status">
          <AlertCircle size={16} />
          <span>You have unsaved changes. Click "Save changes" below to apply them.</span>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="settings-cards-stack">
        {/* 1. Business */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <Building2 size={18} className="text-sky-500" />
            <h2>Business Information</h2>
          </div>
          <div className="addr-form-grid">
            <div className="form-group">
              <label>Business Name *</label>
              <input
                type="text"
                className="form-input"
                value={businessName}
                onChange={(e) => {
                  setBusinessName(e.target.value);
                  markDirty();
                }}
                required
              />
            </div>
            <div className="form-group">
              <label>Business Hours</label>
              <input
                type="text"
                className="form-input"
                value={businessHoursText}
                onChange={(e) => {
                  setBusinessHoursText(e.target.value);
                  markDirty();
                }}
                placeholder="6:00 AM – 10:00 PM (All 7 Days)"
              />
            </div>
          </div>
          <div className="form-group" style={{ marginTop: '0.85rem' }}>
            <label>Address *</label>
            <input
              type="text"
              className="form-input"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                markDirty();
              }}
              required
            />
          </div>
        </section>

        {/* 2. Contact */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <Phone size={18} className="text-sky-500" />
            <h2>Contact & Social Links</h2>
          </div>
          <div className="addr-form-grid">
            <div className="form-group">
              <label>Public Support Phone *</label>
              <input
                type="tel"
                className="form-input"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  markDirty();
                }}
                required
              />
            </div>
            <div className="form-group">
              <label>Public Email (Optional — hidden on website if empty)</label>
              <input
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  markDirty();
                }}
                placeholder="Leave empty to hide email"
              />
            </div>
            <div className="form-group">
              <label>WhatsApp Link (Optional)</label>
              <input
                type="text"
                className="form-input"
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  markDirty();
                }}
                placeholder="https://wa.me/91..."
              />
            </div>
            <div className="form-group">
              <label>Instagram Link (Optional)</label>
              <input
                type="text"
                className="form-input"
                value={instagram}
                onChange={(e) => {
                  setInstagram(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <div className="form-group">
              <label>Facebook Link (Optional)</label>
              <input
                type="text"
                className="form-input"
                value={facebook}
                onChange={(e) => {
                  setFacebook(e.target.value);
                  markDirty();
                }}
              />
            </div>
          </div>
        </section>

        {/* 3. Delivery Zones */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <MapPin size={18} className="text-sky-500" />
            <h2>Delivery Zones (Areas & Pincodes)</h2>
          </div>
          <div className="zones-input-row">
            <input
              type="text"
              className="form-input"
              value={newZone}
              onChange={(e) => setNewZone(e.target.value)}
              placeholder="Add pincode or locality (e.g. 722150, Sarenga)"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddZone();
                }
              }}
            />
            <Button variant="secondary" size="sm" leftIcon={<Plus size={15} />} onClick={handleAddZone}>
              Add
            </Button>
          </div>
          <div className="zones-chips-wrap">
            {deliveryZones.length === 0 ? (
              <p className="text-muted">No zones restricted — all pincodes accepted.</p>
            ) : (
              deliveryZones.map((z) => (
                <span key={z} className="zone-chip">
                  {z}
                  <Button
                    variant="icon"
                    size="sm"
                    className="zone-remove-btn"
                    style={{ minHeight: '28px', minWidth: '28px', padding: '2px', border: 'none', background: 'transparent' }}
                    onClick={() => handleRemoveZone(z)}
                    aria-label={`Remove ${z}`}
                  >
                    <X size={13} />
                  </Button>
                </span>
              ))
            )}
          </div>
        </section>

        {/* 4. Operations */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <Sliders size={18} className="text-sky-500" />
            <h2>Operations Rules</h2>
          </div>
          <div className="form-group" style={{ maxWidth: '280px' }}>
            <label>Max Active Orders Per Partner</label>
            <input
              type="number"
              min="1"
              max="20"
              className="form-input"
              value={maxActiveOrdersPerPartner}
              onChange={(e) => {
                setMaxActiveOrdersPerPartner(Number(e.target.value));
                markDirty();
              }}
            />
          </div>

          <label className="water-checkbox" style={{ marginTop: '0.85rem' }}>
            <input
              type="checkbox"
              checked={autoApproveDealers}
              onChange={(e) => {
                setAutoApproveDealers(e.target.checked);
                markDirty();
              }}
            />
            <span>Auto-approve dealers on registration (default OFF)</span>
          </label>
        </section>

        <div className="settings-save-row">
          <Button type="submit" variant="primary" loading={saving} leftIcon={<Save size={16} />}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>

      {/* 5. Owner Account Password */}
      <section className="portal-card glass" style={{ marginTop: '1.5rem' }}>
        <div className="portal-card-head">
          <Lock size={18} className="text-sky-500" />
          <h2>Owner Account Password</h2>
        </div>
        <form onSubmit={handlePasswordChange} className="addr-form-grid">
          <div className="form-group">
            <label>Current Password</label>
            <input
              type="password"
              className="form-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>New Password (min 6 chars)</label>
            <input
              type="password"
              minLength={6}
              className="form-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Confirm Password</label>
            <input
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group" style={{ alignSelf: 'flex-end' }}>
            <Button type="submit" variant="secondary" loading={savingPassword}>
              {savingPassword ? 'Updating…' : 'Change Password'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
