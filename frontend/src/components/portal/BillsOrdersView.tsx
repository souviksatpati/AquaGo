import { useState, useMemo } from 'react';
import {
  Receipt,
  Phone,
  Printer,
  XCircle,
  UserCheck,
  RefreshCw,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
  MapPin,
} from 'lucide-react';
import { Button, Card, Badge, Tabs, EmptyState, Skeleton, Modal, PageHeader } from '../ui';
import type { Order } from '../../types';
import type { BadgeVariant } from '../ui';

type FilterKey = 'all' | 'active' | 'delivered' | 'cancelled';

const STATUS_LABELS: Record<string, string> = {
  PENDING_ASSIGNMENT: 'Pending Assignment',
  ASSIGNED: 'Partner Assigned',
  ACCEPTED: 'Accepted by Partner',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

function getStatusBadgeVariant(status: string): BadgeVariant {
  const s = status.toUpperCase();
  if (s === 'DELIVERED') return 'success';
  if (s === 'CANCELLED') return 'danger';
  if (s === 'PENDING_ASSIGNMENT') return 'warning';
  if (s === 'OUT_FOR_DELIVERY' || s === 'ACCEPTED' || s === 'ASSIGNED') return 'primary';
  return 'neutral';
}

interface BillsOrdersViewProps {
  title: string;
  subtitle: string;
  orders: Order[];
  loading: boolean;
  onRefresh: () => void;
  onOrderNow?: () => void;
  onCancelOrder?: (orderId: string) => Promise<void>;
  cancellingId?: string | null;
  isDealer?: boolean;
}

export default function BillsOrdersView({
  title,
  subtitle,
  orders,
  loading,
  onRefresh,
  onOrderNow,
  onCancelOrder,
  cancellingId,
  isDealer = false,
}: BillsOrdersViewProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [expandedItemsIds, setExpandedItemsIds] = useState<Record<string, boolean>>({});
  const [expandedDetailId, setExpandedDetailId] = useState<string | null>(null);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);

  const counts = useMemo(() => {
    const active = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(String(o.status).toUpperCase())).length;
    const delivered = orders.filter((o) => String(o.status).toUpperCase() === 'DELIVERED').length;
    const cancelled = orders.filter((o) => String(o.status).toUpperCase() === 'CANCELLED').length;
    return { all: orders.length, active, delivered, cancelled };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const s = String(o.status).toUpperCase();
      if (filter === 'active') return s !== 'DELIVERED' && s !== 'CANCELLED';
      if (filter === 'delivered') return s === 'DELIVERED';
      if (filter === 'cancelled') return s === 'CANCELLED';
      return true;
    });
  }, [orders, filter]);

  const formatAmount = (order: Order) =>
    order.totalAmountPaise !== undefined ? order.totalAmountPaise / 100 : order.totalAmount || 0;

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handlePrint = (order: Order) => {
    setPrintOrder(order);
    setTimeout(() => window.print(), 120);
  };

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <Button
            variant="secondary"
            size="sm"
            responsiveIconOnly
            leftIcon={<RefreshCw size={16} />}
            onClick={onRefresh}
            aria-label="Refresh orders"
          >
            Refresh
          </Button>
        }
      />

      <div style={{ marginBottom: '1rem' }}>
        <Tabs
          activeId={filter}
          onChange={setFilter}
          items={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'active', label: 'Active', count: counts.active },
            { id: 'delivered', label: 'Delivered', count: counts.delivered },
            { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
          ]}
        />
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <Skeleton height="148px" />
          <Skeleton height="148px" />
          <Skeleton height="148px" />
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Receipt size={26} />}
          title={orders.length === 0 ? (isDealer ? 'No wholesale orders yet' : 'No orders yet') : 'No matching orders'}
          description={
            orders.length === 0
              ? 'Your orders, live delivery status, and printable bills will appear here.'
              : 'Try switching the filter chip above to view other orders.'
          }
          action={
            orders.length === 0 && onOrderNow ? (
              <Button variant="primary" leftIcon={<ShoppingBag size={16} />} onClick={onOrderNow}>
                Order Water Now
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="bills-cards-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {filteredOrders.map((order) => {
            const statusKey = String(order.status || 'PENDING_ASSIGNMENT').toUpperCase();
            const statusLabel = STATUS_LABELS[statusKey] || statusKey.replace(/_/g, ' ');
            const items = order.items || [];
            const showAllItems = Boolean(expandedItemsIds[order.id]);
            const visibleItems = showAllItems ? items : items.slice(0, 3);
            const hiddenCount = Math.max(0, items.length - 3);
            const payStatus = String(order.payment?.status || order.paymentStatus || 'PENDING').toUpperCase();
            const payMethod = String(order.payment?.method || order.paymentMode || 'COD').toUpperCase();
            const partnerName = (order as any).partner?.name || order.partnerName;
            const partnerPhone = (order as any).partner?.phone || order.partnerPhone;
            const isExpanded = expandedDetailId === order.id;
            const canCancel = Boolean(onCancelOrder) && ['PENDING_ASSIGNMENT', 'ASSIGNED', 'ACCEPTED'].includes(statusKey);

            return (
              <Card key={order.id} className="bill-order-card" compact>
                {/* Top Row: Order Number + Status Badge | Date */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.05rem', fontFamily: 'var(--font-head)' }}>
                        {order.orderNumber || order.id}
                      </strong>
                      <Badge variant={getStatusBadgeVariant(statusKey)}>{statusLabel}</Badge>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {formatDate(order.createdAt)}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, fontFamily: 'var(--font-head)', color: 'var(--text)' }}>
                      ₹{formatAmount(order).toFixed(0)}
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end', marginTop: '0.2rem' }}>
                      <Badge variant="neutral">{payMethod}</Badge>
                      <Badge variant={payStatus === 'PAID' ? 'success' : 'warning'}>{payStatus}</Badge>
                    </div>
                  </div>
                </div>

                {/* Items as compact chips (collapse after 3) */}
                {items.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.75rem' }}>
                    {visibleItems.map((item, idx) => (
                      <Badge key={`${order.id}-item-${idx}`} variant="info">
                        {item.productName} × {item.quantity}
                      </Badge>
                    ))}
                    {hiddenCount > 0 && !showAllItems && (
                      <Button
                        variant="ghost"
                        size="sm"
                        style={{ minHeight: '32px', padding: '0.15rem 0.6rem', fontSize: '0.8rem' }}
                        onClick={() => setExpandedItemsIds((p) => ({ ...p, [order.id]: true }))}
                      >
                        +{hiddenCount} more
                      </Button>
                    )}
                  </div>
                )}

                {/* Delivery Partner Row */}
                {partnerName && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.6rem',
                      marginTop: '0.75rem',
                      padding: '0.55rem 0.75rem',
                      background: 'var(--surface-2)',
                      borderRadius: 'var(--radius-sm)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.9rem' }}>
                      <UserCheck size={16} color="var(--primary)" />
                      <span>
                        Partner: <strong>{partnerName}</strong>
                      </span>
                    </div>
                    {partnerPhone && (
                      <a
                        href={`tel:${partnerPhone}`}
                        className="ago-btn ago-btn--secondary ago-btn--sm"
                      >
                        <Phone size={15} />
                        <span>Call</span>
                      </a>
                    )}
                  </div>
                )}

                {/* Actions Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginTop: '0.85rem', flexWrap: 'wrap' }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedDetailId(isExpanded ? null : order.id)}
                    rightIcon={isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  >
                    {isExpanded ? 'Hide Details' : 'Details & Bill'}
                  </Button>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {canCancel && onCancelOrder && (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={cancellingId === order.id}
                        leftIcon={<XCircle size={15} />}
                        onClick={() => onCancelOrder(order.id)}
                      >
                        Cancel Order
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Printer size={15} />}
                      onClick={() => handlePrint(order)}
                    >
                      Print Bill
                    </Button>
                  </div>
                </div>

                {/* Expandable Details View */}
                {isExpanded && (
                  <div
                    style={{
                      marginTop: '0.85rem',
                      paddingTop: '0.85rem',
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.6rem',
                      fontSize: '0.9rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}>
                      <MapPin size={16} style={{ marginTop: 2, flexShrink: 0, color: 'var(--primary)' }} />
                      <span>
                        <strong>Delivery Address:</strong> {order.deliveryAddress || '—'}
                      </span>
                    </div>
                    {order.deliveryCode && statusKey !== 'DELIVERED' && statusKey !== 'CANCELLED' && (
                      <div>
                        <strong>Delivery Code:</strong>{' '}
                        <Badge variant="primary">{order.deliveryCode}</Badge>
                      </div>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.25rem' }}>
                      {items.map((item, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>
                            {item.productName} × {item.quantity}
                          </span>
                          <strong>
                            ₹{(((item.totalPricePaise ?? (item.pricePaise || 0) * item.quantity) || 0) / 100).toFixed(0)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Printable Bill Modal */}
      <Modal
        open={Boolean(printOrder)}
        onClose={() => setPrintOrder(null)}
        title={`Invoice ${printOrder?.orderNumber || ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPrintOrder(null)}>
              Close
            </Button>
            <Button variant="primary" leftIcon={<Printer size={16} />} onClick={() => window.print()}>
              Print Invoice
            </Button>
          </>
        }
      >
        {printOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div>
              <strong>AquaGo Pure Water Delivery</strong>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.875rem' }}>
                Order: {printOrder.orderNumber} • {formatDate(printOrder.createdAt)}
              </p>
            </div>
            <hr />
            <div>
              <strong>Delivery Address:</strong>
              <p style={{ margin: '0.2rem 0 0' }}>{printOrder.deliveryAddress}</p>
            </div>
            <hr />
            {printOrder.items?.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>
                  {item.productName} × {item.quantity}
                </span>
                <strong>
                  ₹{(((item.totalPricePaise ?? (item.pricePaise || 0) * item.quantity) || 0) / 100).toFixed(0)}
                </strong>
              </div>
            ))}
            <hr />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem' }}>
              <strong>Total</strong>
              <strong>₹{formatAmount(printOrder).toFixed(0)}</strong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
