import { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, XCircle, Ban, RotateCcw, Building2, Phone, Mail, MapPin } from 'lucide-react';
import { apiAdmin } from '../../services/api';
import type { DealerUser, Order, NotificationType } from '../../types';

interface AdminDealersPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

type DealerTab = 'pending' | 'approved' | 'inactive';

export default function AdminDealersPage({ onNotify }: AdminDealersPageProps) {
  const [dealers, setDealers] = useState<DealerUser[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<DealerTab>('pending');
  const [rejectTarget, setRejectTarget] = useState<DealerUser | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dealersRes, ordersRes] = await Promise.all([
        apiAdmin.getDealers(),
        apiAdmin.getOrders().catch(() => ({ orders: [] })),
      ]);
      setDealers(dealersRes.dealers || []);
      setOrders(ordersRes.orders || []);
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to load dealers', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pending = dealers.filter((d) => String(d.status).toUpperCase() === 'PENDING');
  const approved = dealers.filter((d) => String(d.status).toUpperCase() === 'APPROVED');
  const inactive = dealers.filter((d) => ['REJECTED', 'SUSPENDED'].includes(String(d.status).toUpperCase()));

  const displayed = tab === 'pending' ? pending : tab === 'approved' ? approved : inactive;

  const getDealerStats = (dealerId: string) => {
    const dOrders = orders.filter((o) => o.customerId === dealerId && o.status !== 'CANCELLED');
    const totalPaise = dOrders.reduce((s, o) => s + (o.totalAmountPaise ?? (o.totalAmount || 0) * 100), 0);
    return { count: dOrders.length, totalInr: totalPaise / 100 };
  };

  const handleAction = async (action: 'approve' | 'suspend' | 'reactivate', id: string) => {
    try {
      if (action === 'approve') await apiAdmin.approveDealer(id);
      else if (action === 'suspend') await apiAdmin.suspendDealer(id);
      else await apiAdmin.reactivateDealer(id);
      onNotify?.(`Dealer ${action}d successfully`, 'success');
      await loadData();
    } catch (err: any) {
      onNotify?.(err?.message || `Failed to ${action} dealer`, 'error');
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    try {
      await apiAdmin.rejectDealer(rejectTarget.id, rejectReason.trim() || 'Not approved');
      setRejectTarget(null);
      setRejectReason('');
      onNotify?.('Dealer rejected', 'info');
      await loadData();
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to reject dealer', 'error');
    }
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header">
        <h1>Dealers</h1>
        <p className="portal-page-subtitle">Approve wholesale dealer applications and monitor bulk accounts.</p>
      </div>

      <div className="partner-tabs-bar" role="tablist">
        <button type="button" className={`partner-tab-btn ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
          Pending ({pending.length})
        </button>
        <button type="button" className={`partner-tab-btn ${tab === 'approved' ? 'active' : ''}`} onClick={() => setTab('approved')}>
          Approved ({approved.length})
        </button>
        <button type="button" className={`partner-tab-btn ${tab === 'inactive' ? 'active' : ''}`} onClick={() => setTab('inactive')}>
          Rejected / Suspended ({inactive.length})
        </button>
      </div>

      {loading ? (
        <div className="skeleton-row" />
      ) : displayed.length === 0 ? (
        <div className="portal-empty-state glass">
          <Building2 size={36} />
          <h3>No dealers in this tab</h3>
          <p>Dealer applications and accounts will appear here.</p>
        </div>
      ) : (
        <div className="dealers-cards-grid">
          {displayed.map((d) => {
            const st = getDealerStats(d.id);
            const statusUpper = String(d.status).toUpperCase();
            return (
              <article key={d.id} className="portal-card glass dealer-admin-card">
                <div className="dealer-card-head">
                  <div>
                    <h3>{d.businessName}</h3>
                    <span>{d.contactName}</span>
                  </div>
                  <span className={`order-status-pill status-${statusUpper.toLowerCase()}`}>{statusUpper}</span>
                </div>

                <div className="dealer-card-details">
                  <div><Phone size={14} /> {d.mobile || d.phone}</div>
                  <div><Mail size={14} /> {d.email}</div>
                  <div><MapPin size={14} /> {d.businessAddress}</div>
                  {d.gstin && <div>GSTIN: <strong>{d.gstin}</strong></div>}
                  <div>
                    Applied: {new Date(d.createdAt).toLocaleDateString('en-IN')} • Orders: <strong>{st.count}</strong> • Total: <strong>₹{st.totalInr.toFixed(0)}</strong>
                  </div>
                </div>

                <div className="dealer-card-actions">
                  {statusUpper === 'PENDING' && (
                    <>
                      <button type="button" className="btn-primary btn-sm" onClick={() => handleAction('approve', d.id)}>
                        <CheckCircle2 size={15} /> Approve
                      </button>
                      <button type="button" className="btn-danger btn-sm" onClick={() => setRejectTarget(d)}>
                        <XCircle size={15} /> Reject
                      </button>
                    </>
                  )}
                  {statusUpper === 'APPROVED' && (
                    <button type="button" className="btn-danger btn-sm" onClick={() => handleAction('suspend', d.id)}>
                      <Ban size={15} /> Suspend
                    </button>
                  )}
                  {(statusUpper === 'REJECTED' || statusUpper === 'SUSPENDED') && (
                    <button type="button" className="btn-primary btn-sm" onClick={() => handleAction('reactivate', d.id)}>
                      <RotateCcw size={15} /> Reactivate
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <div className="modal-backdrop" onClick={() => setRejectTarget(null)}>
          <div className="modal-card glass" onClick={(e) => e.stopPropagation()}>
            <h3>Reject {rejectTarget.businessName}</h3>
            <div className="water-field" style={{ margin: '0.75rem 0' }}>
              <label>Rejection Reason</label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter reason for rejection"
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn-danger btn-sm" onClick={handleRejectSubmit}>Confirm Reject</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setRejectTarget(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
