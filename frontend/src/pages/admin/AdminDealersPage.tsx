import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  Building2,
  Phone,
  Mail,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { apiAdmin } from '../../services/api';
import { Button, Card, Badge, Tabs, Modal, Input, EmptyState, Skeleton, PageHeader } from '../../components/ui';
import type { DealerUser, Order, NotificationType } from '../../types';
import type { BadgeVariant } from '../../components/ui';

interface AdminDealersPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

type DealerTab = 'pending' | 'approved' | 'inactive';

function getDealerStatusVariant(status: string): BadgeVariant {
  const s = status.toUpperCase();
  if (s === 'APPROVED') return 'success';
  if (s === 'PENDING') return 'warning';
  if (s === 'REJECTED' || s === 'SUSPENDED') return 'danger';
  return 'neutral';
}

export default function AdminDealersPage({ onNotify }: AdminDealersPageProps) {
  const [dealers, setDealers] = useState<DealerUser[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<DealerTab>('pending');
  const [rejectTarget, setRejectTarget] = useState<DealerUser | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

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
    setBusyId(id);
    try {
      if (action === 'approve') await apiAdmin.approveDealer(id);
      else if (action === 'suspend') await apiAdmin.suspendDealer(id);
      else await apiAdmin.reactivateDealer(id);
      onNotify?.(`Dealer ${action}d successfully`, 'success');
      await loadData();
    } catch (err: any) {
      onNotify?.(err?.message || `Failed to ${action} dealer`, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim() || 'Application does not meet wholesale requirements';
    setBusyId(rejectTarget.id);
    try {
      await apiAdmin.rejectDealer(rejectTarget.id, reason);
      setRejectTarget(null);
      setRejectReason('');
      onNotify?.('Dealer rejected with reason saved', 'info');
      await loadData();
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to reject dealer', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title="Dealers"
        subtitle="Approve wholesale dealer applications and monitor bulk accounts."
        actions={
          <Button
            variant="secondary"
            size="sm"
            responsiveIconOnly
            leftIcon={<RefreshCw size={16} />}
            onClick={loadData}
          >
            Refresh
          </Button>
        }
      />

      <div style={{ marginBottom: '1rem' }}>
        <Tabs
          activeId={tab}
          onChange={setTab}
          items={[
            { id: 'pending', label: 'Pending', count: pending.length },
            { id: 'approved', label: 'Approved', count: approved.length },
            { id: 'inactive', label: 'Rejected / Suspended', count: inactive.length },
          ]}
        />
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <Skeleton height="140px" />
          <Skeleton height="140px" />
        </div>
      ) : displayed.length === 0 ? (
        <EmptyState
          icon={<Building2 size={26} />}
          title="No dealers in this tab"
          description="Wholesale dealer applications and accounts will appear here."
        />
      ) : (
        <div className="dealers-cards-grid">
          {displayed.map((d) => {
            const st = getDealerStats(d.id);
            const statusUpper = String(d.status).toUpperCase();
            const bizName = d.businessName || d.contactName || d.name || 'Dealer';
            const contact = d.contactName || d.name || '';
            const isBusy = busyId === d.id;

            return (
              <Card key={d.id} compact className="dealer-admin-card">
                <div className="dealer-card-head">
                  <div>
                    <h3 style={{ margin: 0 }}>{bizName}</h3>
                    {contact && <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Contact: {contact}</span>}
                  </div>
                  <Badge variant={getDealerStatusVariant(statusUpper)}>{statusUpper}</Badge>
                </div>

                <div className="dealer-card-details" style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div><Phone size={14} /> {d.mobile || d.phone || '—'}</div>
                  <div><Mail size={14} /> {d.email}</div>
                  <div><MapPin size={14} /> {d.businessAddress || '—'}</div>
                  {d.gstin && <div>GSTIN: <strong>{d.gstin}</strong></div>}
                  {statusUpper === 'REJECTED' && d.rejectionReason && (
                    <div style={{ color: 'var(--danger)', fontSize: '0.875rem', fontWeight: 600 }}>
                      Rejection reason: {d.rejectionReason}
                    </div>
                  )}
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Applied: {new Date(d.createdAt).toLocaleDateString('en-IN')} • Orders: <strong>{st.count}</strong> • Total: <strong>₹{st.totalInr.toFixed(0)}</strong>
                  </div>
                </div>

                <div className="dealer-card-actions" style={{ marginTop: '0.85rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {statusUpper === 'PENDING' && (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isBusy}
                        leftIcon={<CheckCircle2 size={15} />}
                        onClick={() => handleAction('approve', d.id)}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isBusy}
                        leftIcon={<XCircle size={15} />}
                        onClick={() => {
                          setRejectTarget(d);
                          setRejectReason('');
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {statusUpper === 'APPROVED' && (
                    <Button
                      variant="danger"
                      size="sm"
                      loading={isBusy}
                      leftIcon={<Ban size={15} />}
                      onClick={() => handleAction('suspend', d.id)}
                    >
                      Suspend
                    </Button>
                  )}
                  {(statusUpper === 'REJECTED' || statusUpper === 'SUSPENDED') && (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={isBusy}
                      leftIcon={<RotateCcw size={15} />}
                      onClick={() => handleAction('reactivate', d.id)}
                    >
                      Reactivate
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.businessName || rejectTarget?.contactName || 'Dealer'}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={busyId === rejectTarget?.id}
              onClick={handleRejectSubmit}
            >
              Confirm Reject
            </Button>
          </>
        }
      >
        <Input
          label="Rejection Reason"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Enter reason for rejection (shown to dealer)"
          required
        />
      </Modal>
    </div>
  );
}
