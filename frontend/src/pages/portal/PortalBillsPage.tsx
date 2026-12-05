// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Customer My Bills (Order History, Details, Printable Bill)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Receipt,
  Phone,
  Printer,
  XCircle,
  UserCheck,
  Clock,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react';
import { apiCustomer } from '../../services/api';
import type { Order, NotificationType } from '../../types';

interface PortalBillsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_ASSIGNMENT: 'Pending Assignment',
  ASSIGNED: 'Partner Assigned',
  ACCEPTED: 'Accepted by Partner',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const CANCELLABLE_STATUSES = ['PENDING_ASSIGNMENT', 'ASSIGNED', 'ACCEPTED'];

export default function PortalBillsPage({ onNotify }: PortalBillsPageProps) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiCustomer.getOrders();
      const fetched = res.orders || [];
      setOrders(fetched);
      // Keep open modal synced with latest order state
      setSelectedOrder((prev) => (prev ? fetched.find((o) => o.id === prev.id) || prev : null));
    } catch (err: any) {
      if (!silent) onNotify?.(err.message || 'Failed to load orders.', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [onNotify]);

  // Initial load + 15s polling for live status updates
  useEffect(() => {
    fetchOrders(false);
    const interval = setInterval(() => fetchOrders(true), 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleCancelOrder = async (orderId: string) => {
    if (cancellingId) return;
    setCancellingId(orderId);
    try {
      const res = await apiCustomer.cancelOrder(orderId, 'Cancelled by customer');
      onNotify?.('Order cancelled and stock restored.', 'info');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setSelectedOrder(res.order);
    } catch (err: any) {
      onNotify?.(err.message || 'Could not cancel order.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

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

  const getPaymentBadge = (order: Order) => {
    const status = String(order.payment?.status || order.paymentStatus || 'PENDING').toUpperCase();
    const method = String(order.payment?.method || order.paymentMode || 'COD').toUpperCase();
    return { status, method };
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header-between">
        <div>
          <h1>My Bills & Orders</h1>
          <p className="portal-page-subtitle">
            View your order history, live delivery status, partner contact, and printable bills.
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={() => fetchOrders(false)}
          title="Refresh Orders"
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="skeleton-list">
          <div className="skeleton-row" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : orders.length === 0 ? (
        <div className="portal-card glass empty-state-box">
          <Receipt size={40} className="text-sky-500" />
          <h3>No orders yet</h3>
          <p>When you place a water order, your bills and live delivery updates will appear here.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate('/portal')}
          >
            <ShoppingBag size={16} /> Order Water Now
          </button>
        </div>
      ) : (
        <div className="bills-orders-list">
          {orders.map((order) => {
            const total = formatAmount(order);
            const totalQty = (order.items || []).reduce((s, i) => s + i.quantity, 0);
            const { status: payStatus, method: payMethod } = getPaymentBadge(order);

            return (
              <article
                key={order.id}
                className="bill-order-card glass"
                onClick={() => setSelectedOrder(order)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedOrder(order);
                }}
              >
                <div className="bill-card-top">
                  <div>
                    <strong className="bill-order-num">{order.orderNumber || order.id}</strong>
                    <span className="bill-order-date">{formatDate(order.createdAt)}</span>
                  </div>
                  <span className={`order-status-pill status-${order.status.toLowerCase()}`}>
                    {STATUS_LABELS[order.status] || order.status}
                  </span>
                </div>

                <div className="bill-card-mid">
                  <div className="bill-items-summary">
                    {(order.items || []).map((it, idx) => (
                      <span key={idx} className="bill-item-chip">
                        {it.quantity}× {it.productName}
                      </span>
                    ))}
                  </div>
                  <div className="bill-amount-col">
                    <strong className="bill-total">₹{total}</strong>
                    <span className="bill-qty-meta">
                      {totalQty} {totalQty === 1 ? 'unit' : 'units'} • {payMethod} ({payStatus})
                    </span>
                  </div>
                </div>

                {order.partnerName && order.status !== 'PENDING_ASSIGNMENT' && (
                  <div className="bill-partner-strip">
                    <UserCheck size={14} className="text-sky-500" />
                    <span>
                      Delivery Partner: <strong>{order.partnerName}</strong>
                    </span>
                    {order.partnerPhone && <span>• {order.partnerPhone}</span>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* ─── FULL ORDER DETAIL & PRINTABLE BILL MODAL ─── */}
      {selectedOrder && (
        <div className="portal-modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div
            className="portal-modal-card glass printable-bill-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head no-print">
              <div>
                <h2>Order {selectedOrder.orderNumber || selectedOrder.id}</h2>
                <span className={`order-status-pill status-${selectedOrder.status.toLowerCase()}`}>
                  {STATUS_LABELS[selectedOrder.status] || selectedOrder.status}
                </span>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Print Header (visible on print) */}
            <div className="print-only-header">
              <h1>AquaGo Pure Water Delivery — Tax Invoice / Bill</h1>
              <p>Order: {selectedOrder.orderNumber || selectedOrder.id}</p>
              <p>Date: {formatDate(selectedOrder.createdAt)}</p>
            </div>

            {/* Partner Contact Card (ONLY when assigned) */}
            {selectedOrder.partnerName && selectedOrder.status !== 'PENDING_ASSIGNMENT' ? (
              <div className="detail-partner-box">
                <div>
                  <span className="detail-label">Delivery Partner</span>
                  <strong>{selectedOrder.partnerName}</strong>
                  {selectedOrder.partnerPhone && <p>{selectedOrder.partnerPhone}</p>}
                </div>
                {selectedOrder.partnerPhone && (
                  <a
                    href={`tel:${selectedOrder.partnerPhone}`}
                    className="btn-primary btn-sm no-print"
                  >
                    <Phone size={15} /> Call Partner
                  </a>
                )}
              </div>
            ) : selectedOrder.status === 'PENDING_ASSIGNMENT' ? (
              <div className="detail-pending-box">
                <Clock size={16} />
                <span>
                  Status: <strong>Pending Assignment</strong> — Finding an available delivery partner.
                </span>
              </div>
            ) : null}

            {/* Delivery Address & Payment Info */}
            <div className="detail-info-grid">
              <div>
                <span className="detail-label">Delivery Address</span>
                <p>
                  {selectedOrder.deliveryAddress}
                  {selectedOrder.deliveryArea ? `, ${selectedOrder.deliveryArea}` : ''}
                  {selectedOrder.pincode ? ` — ${selectedOrder.pincode}` : ''}
                </p>
                {selectedOrder.notes && <p className="detail-note">Note: {selectedOrder.notes}</p>}
              </div>
              <div>
                <span className="detail-label">Payment</span>
                <p>
                  Method: <strong>{getPaymentBadge(selectedOrder).method}</strong>
                  <br />
                  Status: <strong>{getPaymentBadge(selectedOrder).status}</strong>
                </p>
              </div>
            </div>

            {/* Itemized Bill Table */}
            <div className="bill-table-wrap">
              <table className="bill-items-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((item, i) => {
                    const unit = item.pricePaise ? item.pricePaise / 100 : item.pricePerUnit || 0;
                    const line = item.totalPricePaise ? item.totalPricePaise / 100 : item.totalPrice || unit * item.quantity;
                    return (
                      <tr key={i}>
                        <td>{item.productName}</td>
                        <td>{item.quantity}</td>
                        <td>₹{unit}</td>
                        <td>₹{line}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>
                      <strong>Total Amount</strong>
                    </td>
                    <td>
                      <strong>₹{formatAmount(selectedOrder)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Order Status Timeline */}
            {selectedOrder.timeline && selectedOrder.timeline.length > 0 && (
              <div className="detail-timeline-box no-print">
                <span className="detail-label">Order Timeline</span>
                <ul className="timeline-list">
                  {selectedOrder.timeline.map((t, idx) => (
                    <li key={idx}>
                      <span className="tl-status">{STATUS_LABELS[t.status] || t.status}</span>
                      <span className="tl-time">{formatDate(t.time)}</span>
                      {t.note && <span className="tl-note">{t.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Modal Actions */}
            <div className="modal-actions no-print">
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print Bill
              </button>

              {CANCELLABLE_STATUSES.includes(selectedOrder.status) && (
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  disabled={cancellingId === selectedOrder.id}
                  onClick={() => handleCancelOrder(selectedOrder.id)}
                >
                  <XCircle size={15} />
                  {cancellingId === selectedOrder.id ? 'Cancelling…' : 'Cancel Order'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
