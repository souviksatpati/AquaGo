// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Partner Fleet (Pending / Active / Inactive + Details)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Plus,
  CheckCircle2,
  XCircle,
  Edit2,
  Power,
  Eye,
  Phone,
  X,
  Truck,
} from 'lucide-react';
import { apiAdmin } from '../../services/api';
import DateRangeFilterBar, { useUrlDateRange } from '../../components/admin/DateRangeFilterBar';
import type { PartnerUser, Order, NotificationType } from '../../types';

interface AdminPartnersPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

type FleetTab = 'pending' | 'active' | 'inactive';

export default function AdminPartnersPage({ onNotify }: AdminPartnersPageProps) {
  const [dateRange, setDateRange] = useUrlDateRange();
  const [partners, setPartners] = useState<Array<PartnerUser & { activeOrdersCount?: number }>>([]);
  const [perfMap, setPerfMap] = useState<Record<string, any>>({});
  const [unassignedOrders, setUnassignedOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<FleetTab>('active');

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<PartnerUser | null>(null);
  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPassword, setPPassword] = useState('');
  const [pAddress, setPAddress] = useState('');
  const [saving, setSaving] = useState(false);

  // Reject Reason Modal
  const [rejectTarget, setRejectTarget] = useState<PartnerUser | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Partner Details Modal (assigned & completed orders + manual assignment)
  const [detailPartner, setDetailPartner] = useState<PartnerUser | null>(null);
  const [partnerOrders, setPartnerOrders] = useState<Order[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [manualOrderId, setManualOrderId] = useState('');

  const loadFleet = useCallback(async () => {
    setLoading(true);
    try {
      const [partRes, queueRes, perfRes] = await Promise.all([
        apiAdmin.getPartners(),
        apiAdmin.getNeedsActionQueue().catch(() => ({ orders: [] })),
        apiAdmin
          .getPartnersPerformance({
            range: dateRange.range,
            from: dateRange.range === 'custom' ? dateRange.from : undefined,
            to: dateRange.range === 'custom' ? dateRange.to : undefined,
          })
          .catch(() => ({ partners: [] })),
      ]);
      const list = partRes.partners || [];
      setPartners(list);
      setUnassignedOrders(queueRes.orders || []);
      const nextPerf: Record<string, any> = {};
      for (const row of perfRes.partners || []) {
        nextPerf[row.partnerId] = row;
      }
      setPerfMap(nextPerf);
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to load partner fleet.', 'error');
    } finally {
      setLoading(false);
    }
  }, [dateRange.range, dateRange.from, dateRange.to, onNotify]);

  useEffect(() => {
    loadFleet();
  }, [loadFleet]);

  const pendingPartners = partners.filter((p) => String(p.status).toLowerCase() === 'pending');
  const activePartners = partners.filter(
    (p) => String(p.status).toLowerCase() === 'approved' && p.isActive !== false
  );
  const inactivePartners = partners.filter(
    (p) =>
      ['rejected', 'suspended'].includes(String(p.status).toLowerCase()) ||
      (String(p.status).toLowerCase() === 'approved' && p.isActive === false)
  );

  const displayed =
    tab === 'pending' ? pendingPartners : tab === 'active' ? activePartners : inactivePartners;

  const openAddPartner = () => {
    setEditingPartner(null);
    setPName('');
    setPPhone('');
    setPEmail('');
    setPPassword('');
    setPAddress('');
    setFormOpen(true);
  };

  const openEditPartner = (p: PartnerUser) => {
    setEditingPartner(p);
    setPName(p.name || '');
    setPPhone(p.phone || '');
    setPEmail(p.email || '');
    setPPassword('');
    setPAddress(p.homeAddress || p.address || '');
    setFormOpen(true);
  };

  const handleSavePartner = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPartner) {
        await apiAdmin.updatePartner(editingPartner.id, {
          name: pName.trim(),
          phone: pPhone.trim(),
          homeAddress: pAddress.trim(),
          address: pAddress.trim(),
        });
        onNotify?.('Partner details updated.', 'success');
      } else {
        await apiAdmin.createPartner({
          name: pName.trim(),
          phone: pPhone.trim(),
          email: pEmail.trim(),
          password: pPassword,
          address: pAddress.trim(),
          status: 'APPROVED',
        });
        onNotify?.('Delivery partner added and approved.', 'success');
      }
      setFormOpen(false);
      await loadFleet();
    } catch (err: any) {
      onNotify?.(err.message || 'Could not save partner.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await apiAdmin.approvePartner(id);
      onNotify?.('Partner approved.', 'success');
      await loadFleet();
    } catch (err: any) {
      onNotify?.(err.message || 'Approval failed.', 'error');
    }
  };

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await apiAdmin.rejectPartner(
        rejectTarget.id,
        rejectReason.trim() || 'Application not approved'
      );
      setRejectTarget(null);
      setRejectReason('');
      onNotify?.('Partner application rejected.', 'info');
      await loadFleet();
    } catch (err: any) {
      onNotify?.(err.message || 'Rejection failed.', 'error');
    }
  };

  const handleToggleActive = async (p: PartnerUser) => {
    try {
      if (p.isActive !== false && String(p.status).toLowerCase() === 'approved') {
        await apiAdmin.suspendPartner(p.id);
        onNotify?.('Partner deactivated.', 'info');
      } else {
        await apiAdmin.reactivatePartner(p.id);
        onNotify?.('Partner activated.', 'success');
      }
      await loadFleet();
    } catch (err: any) {
      onNotify?.(err.message || 'Status update failed.', 'error');
    }
  };

  const openDetails = async (p: PartnerUser) => {
    setDetailPartner(p);
    setManualOrderId('');
    setLoadingDetails(true);
    try {
      const res = await apiAdmin.getOrders({ partnerId: p.id });
      setPartnerOrders(res.orders || []);
    } catch {
      setPartnerOrders([]);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleManualAssign = async () => {
    if (!detailPartner || !manualOrderId) return;
    try {
      await apiAdmin.assignOrder(manualOrderId, detailPartner.id);
      onNotify?.('Order assigned to partner.', 'success');
      setManualOrderId('');
      await Promise.all([loadFleet(), openDetails(detailPartner)]);
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to assign order.', 'error');
    }
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header-between">
        <div>
          <h1>Partner Fleet</h1>
          <p className="portal-page-subtitle">
            Approve partner registrations, monitor live workload, and manage delivery availability.
          </p>
        </div>
        <button type="button" className="btn-primary btn-sm" onClick={openAddPartner}>
          <Plus size={16} /> Add Partner
        </button>
      </div>

      <DateRangeFilterBar value={dateRange} onChange={setDateRange} />

      {/* Tabs */}
      <div className="partner-tabs-bar" role="tablist">
        <button
          type="button"
          className={`partner-tab-btn ${tab === 'pending' ? 'active' : ''}`}
          onClick={() => setTab('pending')}
        >
          Pending Approval ({pendingPartners.length})
        </button>
        <button
          type="button"
          className={`partner-tab-btn ${tab === 'active' ? 'active' : ''}`}
          onClick={() => setTab('active')}
        >
          Active ({activePartners.length})
        </button>
        <button
          type="button"
          className={`partner-tab-btn ${tab === 'inactive' ? 'active' : ''}`}
          onClick={() => setTab('inactive')}
        >
          Inactive ({inactivePartners.length})
        </button>
      </div>

      {loading ? (
        <div className="skeleton-list">
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : displayed.length === 0 ? (
        <div className="portal-card glass empty-state-box">
          <Truck size={36} className="text-sky-500" />
          <h3>No partners in {tab}</h3>
          <p>
            {tab === 'pending'
              ? 'New partner applications will appear here for review.'
              : 'Add a delivery partner or approve pending registrations.'}
          </p>
        </div>
      ) : (
        <div className="fleet-cards-grid">
          {displayed.map((p) => {
            const st = String(p.status).toLowerCase();
            return (
              <article key={p.id} className="fleet-partner-card glass">
                <div className="fleet-card-head">
                  <div>
                    <h3>{p.name}</h3>
                    <a href={`tel:${p.phone}`} className="inline-tel-link">
                      <Phone size={12} /> {p.phone}
                    </a>
                  </div>
                  <div className="fleet-badges-col">
                    <span className={`order-status-pill status-${st}`}>
                      {st.toUpperCase()}
                    </span>
                    {st === 'approved' && p.isActive !== false && (
                      <span className={`avail-pill ${p.isOnline ? 'online' : 'offline'}`}>
                        {p.isOnline ? 'Online' : 'Offline'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="fleet-metrics-row">
                  <div>
                    <span>Active Workload</span>
                    <strong>{p.activeOrdersCount ?? 0}</strong>
                  </div>
                  <div>
                    <span>Delivered (Range)</span>
                    <strong>{perfMap[p.id]?.deliveredCount ?? 0}</strong>
                  </div>
                  <div>
                    <span>Items (Range)</span>
                    <strong>{perfMap[p.id]?.jarsDelivered ?? 0}</strong>
                  </div>
                  <div>
                    <span>Amount (Range)</span>
                    <strong>₹{((perfMap[p.id]?.totalRevenuePaise ?? 0) / 100).toFixed(0)}</strong>
                  </div>
                  <div>
                    <span>Total Completed</span>
                    <strong>{p.totalDeliveries ?? 0}</strong>
                  </div>
                </div>

                <div className="addr-card-actions">
                  {st === 'pending' ? (
                    <>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={() => handleApprove(p.id)}
                      >
                        <CheckCircle2 size={13} /> Approve
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        onClick={() => {
                          setRejectTarget(p);
                          setRejectReason('');
                        }}
                      >
                        <XCircle size={13} /> Reject
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn-ghost btn-xs"
                        onClick={() => openDetails(p)}
                      >
                        <Eye size={13} /> Details
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-xs"
                        onClick={() => openEditPartner(p)}
                      >
                        <Edit2 size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-xs"
                        onClick={() => handleToggleActive(p)}
                      >
                        <Power size={13} /> {p.isActive !== false && st === 'approved' ? 'Deactivate' : 'Activate'}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Partner Modal */}
      {formOpen && (
        <div className="portal-modal-overlay" onClick={() => setFormOpen(false)}>
          <div className="portal-modal-card glass" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{editingPartner ? 'Edit Partner' : 'Add Delivery Partner'}</h2>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setFormOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSavePartner} className="portal-form-stack">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Mobile Number *</label>
                <input
                  type="tel"
                  className="form-input"
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  required
                />
              </div>
              {!editingPartner && (
                <>
                  <div className="form-group">
                    <label>Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={pEmail}
                      onChange={(e) => setPEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Password (min 6 chars) *</label>
                    <input
                      type="password"
                      minLength={6}
                      className="form-input"
                      value={pPassword}
                      onChange={(e) => setPPassword(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}
              <div className="form-group">
                <label>Home Address</label>
                <input
                  type="text"
                  className="form-input"
                  value={pAddress}
                  onChange={(e) => setPAddress(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingPartner ? 'Save Changes' : 'Add Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="portal-modal-overlay" onClick={() => setRejectTarget(null)}>
          <div className="portal-modal-card glass" onClick={(e) => e.stopPropagation()}>
            <h2>Reject {rejectTarget.name}</h2>
            <form onSubmit={handleRejectSubmit} className="portal-form-stack">
              <div className="form-group">
                <label>Reason for Rejection *</label>
                <input
                  type="text"
                  className="form-input"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Provide reason"
                  required
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setRejectTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-danger">
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Partner Details & Manual Order Assignment Modal */}
      {detailPartner && (
        <div className="portal-modal-overlay" onClick={() => setDetailPartner(null)}>
          <div className="portal-modal-card glass" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>{detailPartner.name}</h2>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>
                  {detailPartner.phone} • {detailPartner.homeAddress || detailPartner.address || 'No address'}
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setDetailPartner(null)}
              >
                <X size={18} />
              </button>
            </div>

            {unassignedOrders.length > 0 && detailPartner.isActive !== false && (
              <div className="admin-order-actions-box" style={{ marginBottom: '1rem' }}>
                <span className="detail-label">Manually Assign Unassigned Order</span>
                <div className="assign-row">
                  <select
                    className="form-input"
                    value={manualOrderId}
                    onChange={(e) => setManualOrderId(e.target.value)}
                  >
                    <option value="">Select unassigned order…</option>
                    {unassignedOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — ₹{(o.totalAmountPaise ?? 0) / 100} ({o.customerName})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    disabled={!manualOrderId}
                    onClick={handleManualAssign}
                  >
                    Assign
                  </button>
                </div>
              </div>
            )}

            <span className="detail-label">Assigned & Completed Orders</span>
            {loadingDetails ? (
              <div className="skeleton-row" />
            ) : partnerOrders.length === 0 ? (
              <p className="text-muted">No orders assigned to this partner yet.</p>
            ) : (
              <div className="bill-table-wrap">
                <table className="bill-items-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partnerOrders.map((o) => (
                      <tr key={o.id}>
                        <td>{o.orderNumber || o.id}</td>
                        <td>{o.customerName}</td>
                        <td>₹{(o.totalAmountPaise ?? 0) / 100}</td>
                        <td>{o.status.replace(/_/g, ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
