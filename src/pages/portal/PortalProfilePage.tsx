// ═══════════════════════════════════════════
//  AquaGo – Customer My Profile Page
// ═══════════════════════════════════════════

import { useState, useEffect, type FormEvent } from 'react';
import { User, MapPin, Plus, Trash2, Check, Edit2, Navigation } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiCustomer } from '../../services/api';
import ChangePasswordCard from '../../components/ChangePasswordCard';
import type { SavedAddress, NotificationType } from '../../types';

interface PortalProfilePageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function PortalProfilePage({ onNotify }: PortalProfilePageProps) {
  const { user, refreshSessions } = useAuth();

  // Basic Info
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Saved Addresses
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [houseFlat, setHouseFlat] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Bankura');
  const [pincode, setPincode] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);
  const [locating, setLocating] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);

  const loadProfileData = async () => {
    setLoadingAddresses(true);
    try {
      const [profRes, addrRes] = await Promise.all([
        apiCustomer.getProfile().catch(() => null),
        apiCustomer.getAddresses().catch(() => ({ addresses: [] })),
      ]);
      const prof = profRes?.user || profRes?.profile;
      if (prof) {
        setName(prof.name || '');
        setPhone(prof.phone || '');
      }
      setAddresses(addrRes.addresses || []);
    } finally {
      setLoadingAddresses(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 10) {
      onNotify?.('Please enter your name and a valid 10-digit mobile number.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await apiCustomer.updateProfile({ name: name.trim(), phone: phone.trim() });
      refreshSessions();
      onNotify?.('Profile updated successfully.', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const resetAddrForm = () => {
    setShowAddrForm(false);
    setEditingAddrId(null);
    setAddrLabel('Home');
    setHouseFlat('');
    setStreet('');
    setArea('');
    setCity('Bankura');
    setPincode('');
    setAddrPhone(phone || '');
    setLat(undefined);
    setLng(undefined);
  };

  const openEditAddress = (addr: SavedAddress) => {
    setEditingAddrId(addr.id);
    setAddrLabel(addr.label || 'Home');
    setHouseFlat(addr.houseFlat || addr.address || '');
    setStreet(addr.street || '');
    setArea(addr.area || '');
    setCity(addr.city || 'Bankura');
    setPincode(addr.pincode || '');
    setAddrPhone(addr.phone || phone || '');
    setLat(addr.lat);
    setLng(addr.lng);
    setShowAddrForm(true);
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      onNotify?.('Geolocation is not supported by your browser.', 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocating(false);
        onNotify?.('GPS coordinates captured!', 'success');
      },
      () => {
        setLocating(false);
        onNotify?.('Unable to fetch location. Please allow location access.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!houseFlat.trim() || !pincode.trim()) {
      onNotify?.('House/Flat and Pincode are required.', 'error');
      return;
    }
    setSavingAddr(true);
    try {
      const payload = {
        label: addrLabel.trim() || 'Home',
        houseFlat: houseFlat.trim(),
        street: street.trim(),
        area: area.trim(),
        city: city.trim() || 'Bankura',
        pincode: pincode.trim(),
        phone: addrPhone.trim() || phone.trim(),
        lat,
        lng,
      };
      if (editingAddrId) {
        await apiCustomer.updateAddress(editingAddrId, payload);
        onNotify?.('Address updated.', 'success');
      } else {
        await apiCustomer.createAddress(payload);
        onNotify?.('Address saved.', 'success');
      }
      resetAddrForm();
      await loadProfileData();
    } catch (err: any) {
      onNotify?.(err.message || 'Could not save address.', 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await apiCustomer.deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      onNotify?.('Address removed.', 'info');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to delete address.', 'error');
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await apiCustomer.setDefaultAddress(id);
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
      onNotify?.('Default delivery address updated.', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to set default address.', 'error');
    }
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header">
        <h1>My Profile</h1>
        <p className="portal-page-subtitle">Manage your account details, saved delivery addresses, and password.</p>
      </div>

      <div className="portal-profile-grid">
        {/* ─── 1. ACCOUNT DETAILS ─── */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <User size={18} className="text-sky-500" />
            <h2>Personal Details</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="portal-form-stack">
            <div className="form-group">
              <label htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-phone">Mobile Number</label>
              <input
                id="prof-phone"
                type="tel"
                className="form-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input type="email" className="form-input" value={user?.email || ''} disabled />
            </div>

            <button type="submit" className="btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving…' : 'Save Details'}
            </button>
          </form>
        </section>

        {/* ─── 2. CHANGE PASSWORD ─── */}
        <ChangePasswordCard role="customer" onNotify={onNotify} />
      </div>

      {/* ─── 3. SAVED ADDRESSES ─── */}
      <section className="portal-card glass" style={{ marginTop: '1.5rem' }}>
        <div className="portal-card-head-between">
          <div className="portal-card-head">
            <MapPin size={18} className="text-sky-500" />
            <h2>Saved Delivery Addresses</h2>
          </div>
          {!showAddrForm && (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => {
                resetAddrForm();
                setShowAddrForm(true);
              }}
            >
              <Plus size={15} /> Add Address
            </button>
          )}
        </div>

        {showAddrForm && (
          <form onSubmit={handleSaveAddress} className="addr-form-box">
            <div className="addr-form-grid">
              <div className="form-group">
                <label>Label (Home / Office)</label>
                <input
                  type="text"
                  className="form-input"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Home"
                />
              </div>
              <div className="form-group">
                <label>House / Flat No. *</label>
                <input
                  type="text"
                  className="form-input"
                  value={houseFlat}
                  onChange={(e) => setHouseFlat(e.target.value)}
                  placeholder="e.g. Flat 2B, Near Post Office"
                  required
                />
              </div>
              <div className="form-group">
                <label>Street / Landmark</label>
                <input
                  type="text"
                  className="form-input"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Main Road"
                />
              </div>
              <div className="form-group">
                <label>Area / Locality</label>
                <input
                  type="text"
                  className="form-input"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Sarenga"
                />
              </div>
              <div className="form-group">
                <label>City</label>
                <input
                  type="text"
                  className="form-input"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Pincode *</label>
                <input
                  type="text"
                  className="form-input"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="722150"
                  required
                />
              </div>
            </div>

            <div className="addr-form-actions">
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={handleUseLocation}
                disabled={locating}
              >
                <Navigation size={14} /> {locating ? 'Getting GPS…' : lat ? 'GPS Captured ✓' : 'Use my current location'}
              </button>

              <div className="addr-form-right">
                <button type="button" className="btn-ghost btn-sm" onClick={resetAddrForm}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary btn-sm" disabled={savingAddr}>
                  {savingAddr ? 'Saving…' : editingAddrId ? 'Update Address' : 'Save Address'}
                </button>
              </div>
            </div>
          </form>
        )}

        {loadingAddresses ? (
          <div className="skeleton-list">
            <div className="skeleton-row" />
            <div className="skeleton-row" />
          </div>
        ) : addresses.length === 0 ? (
          <div className="empty-state-box">
            <p>No saved addresses yet. Add one for faster checkout.</p>
          </div>
        ) : (
          <div className="saved-addresses-grid">
            {addresses.map((addr) => (
              <div key={addr.id} className={`saved-addr-card ${addr.isDefault ? 'is-default' : ''}`}>
                <div className="addr-card-top">
                  <span className="addr-label-pill">{addr.label || 'Address'}</span>
                  {addr.isDefault && <span className="addr-default-pill">Default</span>}
                </div>
                <p className="addr-line">
                  {[addr.houseFlat, addr.street, addr.area, addr.city].filter(Boolean).join(', ')} —{' '}
                  <strong>{addr.pincode}</strong>
                </p>
                {(addr.latitude ?? addr.lat) && (addr.longitude ?? addr.lng) && (
                  <p className="addr-gps-tag">
                    📍 Pin: {(addr.latitude ?? addr.lat)?.toFixed(4)}, {(addr.longitude ?? addr.lng)?.toFixed(4)}
                  </p>
                )}
                <div className="addr-card-actions">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      className="btn-ghost btn-xs"
                      onClick={() => handleSetDefault(addr.id)}
                    >
                      <Check size={13} /> Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost btn-xs"
                    onClick={() => openEditAddress(addr)}
                  >
                    <Edit2 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn-ghost btn-xs text-danger"
                    onClick={() => handleDeleteAddress(addr.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
