import { Building2, User, Phone, Mail, MapPin, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ChangePasswordCard from '../../components/ChangePasswordCard';
import type { NotificationType } from '../../types';

interface DealerProfilePageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function DealerProfilePage({ onNotify }: DealerProfilePageProps) {
  const { dealer } = useAuth();

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header">
        <h1>Dealer Business Profile</h1>
        <p>Your wholesale account details and security settings</p>
      </div>

      <div className="profile-grid-2">
        <section className="portal-card glass">
          <div className="card-header-inline">
            <Building2 size={18} />
            <h3>Business Information</h3>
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
        </section>

        <ChangePasswordCard role="dealer" onNotify={onNotify} />
      </div>
    </div>
  );
}
