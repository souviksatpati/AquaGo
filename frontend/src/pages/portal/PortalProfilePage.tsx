import { useState, useEffect, type FormEvent } from 'react';
import {
  User,
  MapPin,
  Plus,
  Trash2,
  Check,
  Edit2,
  Navigation,
  Phone,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiCustomer } from '../../services/api';
import ChangePasswordCard from '../../components/ChangePasswordCard';
import { Button, Card, Badge, Input, Modal, EmptyState, Skeleton, PageHeader } from '../../components/ui';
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
  const [showAddrModal, setShowAddrModal] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedAddress | null>(null);
  const [deletingAddr, setDeletingAddr] = useState(false);
  const [merging, setMerging] = useState(false);

  const [addrLabel, setAddrLabel] = useState('Home');
  const [houseFlat, setHouseFlat] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Bankura');
  const [pincode, setPincode] = useState('722150');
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
      onNotify?.(err?.message || 'Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const resetAddrForm = () => {
    setShowAddrModal(false);
    setEditingAddrId(null);
    setAddrLabel('Home');
    setHouseFlat('');
    setStreet('');
    setArea('');
    setCity('Bankura');
    setPincode('722150');
    setAddrPhone(phone || '');
    setLat(undefined);
    setLng(undefined);
  };

  const openAddAddress = () => {
    setEditingAddrId(null);
    setAddrLabel('Home');
    setHouseFlat('');
    setStreet('');
    setArea('');
    setCity('Bankura');
    setPincode('722150');
    setAddrPhone(phone || '');
    setLat(undefined);
    setLng(undefined);
    setShowAddrModal(true);
  };

  const openEditAddress = (addr: SavedAddress) => {
    setEditingAddrId(addr.id);
    setAddrLabel(addr.label || 'Home');
    setHouseFlat(addr.houseFlat || addr.address || '');
    setStreet(addr.street || '');
    setArea(addr.area || '');
    setCity(addr.city || 'Bankura');
    setPincode(addr.pincode || '722150');
    setAddrPhone(addr.phone || phone || '');
    setLat(addr.latitude ?? addr.lat);
    setLng(addr.longitude ?? addr.lng);
    setShowAddrModal(true);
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
        onNotify?.('Could not fetch GPS location. Please allow location access.', 'error');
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
        label: addrLabel,
        houseFlat: houseFlat.trim(),
        street: street.trim(),
        area: area.trim(),
        city: city.trim() || 'Bankura',
        pincode: pincode.trim(),
        phone: addrPhone.trim() || phone.trim(),
        lat,
        lng,
        latitude: lat,
        longitude: lng,
      };
      if (editingAddrId) {
        await apiCustomer.updateAddress(editingAddrId, payload);
        onNotify?.('Address updated.', 'success');
      } else {
        const res: any = await apiCustomer.createAddress(payload);
        onNotify?.(
          res?.deduplicated ? 'Nearby matching address updated.' : 'New delivery address saved!',
          'success'
        );
      }
      resetAddrForm();
      const addrRes = await apiCustomer.getAddresses();
      setAddresses(addrRes.addresses || []);
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to save address.', 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleConfirmDeleteAddress = async () => {
    if (!deleteTarget) return;
    setDeletingAddr(true);
    try {
      await apiCustomer.deleteAddress(deleteTarget.id);
      setAddresses((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      onNotify?.('Address removed.', 'info');
      setDeleteTarget(null);
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to delete address.', 'error');
    } finally {
      setDeletingAddr(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await apiCustomer.setDefaultAddress(id);
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
      onNotify?.('Default delivery address updated.', 'success');
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not update default address.', 'error');
    }
  };

  const handleMergeDuplicates = async () => {
    setMerging(true);
    try {
      const res = await apiCustomer.mergeDuplicateAddresses();
      setAddresses(res.addresses || []);
      onNotify?.(res.message || 'Checked for duplicate addresses.', 'success');
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not merge duplicate addresses.', 'error');
    } finally {
      setMerging(false);
    }
  };

  const initials = (name || user?.name || 'C')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal details, password, and saved delivery addresses."
      />

      {/* Profile Header Card */}
      <Card className="profile-header-card" style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: 'var(--grad-primary)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-head)',
              fontWeight: 800,
              fontSize: '1.25rem',
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{name || user?.name || 'Customer'}</h2>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '0.3rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Phone size={14} /> {phone || user?.phone || '—'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Mail size={14} /> {user?.email || '—'}
              </span>
            </div>
          </div>
        </div>
      </Card>

      <div className="profile-grid-2" style={{ marginBottom: '1.25rem' }}>
        {/* Edit Details Card */}
        <Card>
          <div className="card-header-inline" style={{ marginBottom: '0.9rem' }}>
            <User size={18} />
            <h3 style={{ margin: 0 }}>Edit Details</h3>
          </div>
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
            <Input
              label="Mobile Number"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              required
            />
            <Input label="Email" type="email" value={user?.email || ''} disabled />
            <Button type="submit" variant="primary" loading={savingProfile} fullWidth>
              {savingProfile ? 'Saving…' : 'Save Details'}
            </Button>
          </form>
        </Card>

        {/* Change Password Card */}
        <ChangePasswordCard role="customer" onNotify={onNotify} />
      </div>

      {/* Saved Delivery Addresses */}
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <MapPin size={18} color="var(--primary)" />
            <h3 style={{ margin: 0 }}>Saved Delivery Addresses</h3>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {addresses.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                loading={merging}
                leftIcon={<Sparkles size={15} />}
                onClick={handleMergeDuplicates}
              >
                Merge duplicates
              </Button>
            )}
            <Button variant="primary" size="sm" leftIcon={<Plus size={16} />} onClick={openAddAddress}>
              Add Address
            </Button>
          </div>
        </div>

        {loadingAddresses ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Skeleton height="100px" />
            <Skeleton height="100px" />
          </div>
        ) : addresses.length === 0 ? (
          <EmptyState
            icon={<MapPin size={24} />}
            title="No saved addresses yet"
            description="Add your home or office address for faster 2-hour water delivery."
            action={
              <Button variant="primary" size="sm" leftIcon={<Plus size={16} />} onClick={openAddAddress}>
                Add Address
              </Button>
            }
          />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
              gap: '0.9rem',
            }}
          >
            {addresses.map((addr) => {
              const pinLat = addr.latitude ?? addr.lat;
              const pinLng = addr.longitude ?? addr.lng;
              return (
                <Card key={addr.id} compact style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <Badge variant="neutral">{addr.label || 'Home'}</Badge>
                    {addr.isDefault && <Badge variant="primary">Default</Badge>}
                  </div>

                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)' }}>
                    {[addr.houseFlat, addr.street, addr.area].filter(Boolean).join(', ')}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                    {addr.city} – {addr.pincode} • {addr.phone}
                  </div>

                  {typeof pinLat === 'number' && typeof pinLng === 'number' && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.45rem 0.65rem',
                        background: 'var(--surface-2)',
                        borderRadius: 'var(--radius-xs)',
                        fontSize: '0.82rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <MapPin size={14} color="var(--primary)" />
                        Pin: {pinLat.toFixed(4)}, {pinLng.toFixed(4)}
                      </span>
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${pinLat}&mlon=${pinLng}#map=16/${pinLat}/${pinLng}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontWeight: 600 }}
                      >
                        Map
                      </a>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: 'auto', paddingTop: '0.25rem' }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Edit2 size={14} />}
                      onClick={() => openEditAddress(addr)}
                    >
                      Edit
                    </Button>
                    {!addr.isDefault && (
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Check size={14} />}
                        onClick={() => handleSetDefault(addr.id)}
                      >
                        Set as default
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      leftIcon={<Trash2 size={14} />}
                      onClick={() => setDeleteTarget(addr)}
                    >
                      Delete
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Card>

      {/* Add / Edit Address Bottom Sheet Modal */}
      <Modal
        open={showAddrModal}
        onClose={resetAddrForm}
        title={editingAddrId ? 'Edit Delivery Address' : 'Add Delivery Address'}
      >
        <form onSubmit={handleSaveAddress} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {['Home', 'Office', 'Other'].map((lbl) => (
              <Button
                key={lbl}
                size="sm"
                variant={addrLabel === lbl ? 'primary' : 'ghost'}
                onClick={() => setAddrLabel(lbl)}
              >
                {lbl}
              </Button>
            ))}
          </div>

          <Input
            label="House / Flat / Building *"
            value={houseFlat}
            onChange={(e) => setHouseFlat(e.target.value)}
            placeholder="e.g., N 75, Ground Floor"
            required
          />
          <Input
            label="Street / Landmark"
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            placeholder="Near school or main road"
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <Input
              label="Area / Locality"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Sarenga"
            />
            <Input
              label="Pincode *"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="722150"
              required
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <Input
              label="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <Input
              label="Contact Phone"
              type="tel"
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              size="sm"
              loading={locating}
              leftIcon={<Navigation size={15} />}
              onClick={handleUseLocation}
            >
              {locating ? 'Detecting GPS…' : 'Use Current GPS Location'}
            </Button>
            {typeof lat === 'number' && typeof lng === 'number' && (
              <Badge variant="success">
                Pin: {lat.toFixed(4)}, {lng.toFixed(4)}
              </Badge>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <Button variant="ghost" onClick={resetAddrForm}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingAddr}>
              {savingAddr ? 'Saving…' : 'Save Address'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Address?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deletingAddr} onClick={handleConfirmDeleteAddress}>
              Delete Address
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Are you sure you want to delete{' '}
          <strong>
            {deleteTarget ? [deleteTarget.houseFlat, deleteTarget.area, deleteTarget.pincode].filter(Boolean).join(', ') : ''}
          </strong>
          ?
        </p>
      </Modal>
    </div>
  );
}
