import { Building2, User, Phone, Mail, MapPin, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ChangePasswordCard from '../../components/ChangePasswordCard';
import { Card, PageHeader } from '../../components/ui';
import type { NotificationType } from '../../types';

interface DealerProfilePageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function DealerProfilePage({ onNotify }: DealerProfilePageProps) {
  const { dealer } = useAuth();

  const initials = (dealer?.businessName || dealer?.contactName || 'D')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title="Dealer Business Profile"
        subtitle="Your wholesale account details and security settings."
      />

      <Card style={{ marginBottom: '1.25rem' }}>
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
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{dealer?.businessName || 'Dealer Account'}</h2>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '0.3rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <User size={14} /> {dealer?.contactName || dealer?.name || '—'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Phone size={14} /> {dealer?.mobile || dealer?.phone || '—'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Mail size={14} /> {dealer?.email || '—'}
              </span>
            </div>
          </div>
        </div>
      </Card>

      <div className="profile-grid-2">
        <Card>
          <div className="card-header-inline" style={{ marginBottom: '0.9rem' }}>
            <Building2 size={18} />
            <h3 style={{ margin: 0 }}>Business Information</h3>
          </div>

          <div className="profile-detail-list">
            <div className="profile-detail-row">
              <Building2 size={16} />
              <div>
                <span>Business Name</span>
                <strong>{dealer?.businessName || '—'}</strong>
              </div>
            </div>
            <div className="profile-detail-row">
              <User size={16} />
              <div>
                <span>Contact Name</span>
                <strong>{dealer?.contactName || dealer?.name || '—'}</strong>
              </div>
            </div>
            <div className="profile-detail-row">
              <Phone size={16} />
              <div>
                <span>Mobile</span>
                <strong>{dealer?.mobile || dealer?.phone || '—'}</strong>
              </div>
            </div>
            <div className="profile-detail-row">
              <Mail size={16} />
              <div>
                <span>Email</span>
                <strong>{dealer?.email || '—'}</strong>
              </div>
            </div>
            <div className="profile-detail-row">
              <MapPin size={16} />
              <div>
                <span>Business Address</span>
                <strong>{dealer?.businessAddress || '—'}</strong>
              </div>
            </div>
            <div className="profile-detail-row">
              <FileText size={16} />
              <div>
                <span>GSTIN</span>
                <strong>{dealer?.gstin || 'Not provided'}</strong>
              </div>
            </div>
          </div>
        </Card>

        <ChangePasswordCard role="dealer" onNotify={onNotify} />
      </div>
    </div>
  );
}
