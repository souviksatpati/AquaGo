// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Orders Management (Table + Mobile Cards + Side Panel)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, RefreshCw, X, Phone, MapPin, UserCheck, XCircle } from 'lucide-react';
import { apiAdmin } from '../../services/api';
import LocationMapPicker from '../../components/LocationMapPicker';
import type { Order, PartnerUser, NotificationType } from '../../types';

interface AdminOrdersPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

const PAGE_SIZE = 10;

export default function AdminOrdersPage({ onNotify }: AdminOrdersPageProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [partners, setPartners] = useState<PartnerUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [assignPartnerId, setAssignPartnerId] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, partRes] = await Promise.all([
        apiAdmin.getOrders(),
        apiAdmin.getPartners(),
      ]);
      setOrders(ordRes.orders || []);
      setPartners(
        (partRes.partners || []).filter(
          (p) => String(p.status).toLowerCase() === 'approved' && p.isActive !== false
        )
      );
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to load orders.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (orderTypeFilter && (o.orderType || 'CUSTOMER') !== orderTypeFilter) return false;
      if (dateFilter) {
        const d = o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
        if (d !== dateFilter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          (o.orderNumber || o.id).toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.customerPhone || '').toLowerCase().includes(q) ||
          (o.partnerName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [orders, statusFilter, dateFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openOrderDetail = (ord: Order) => {
    setSelectedOrder(ord);
    setAssignPartnerId(ord.partnerId || '');
    setCancelReason('');
  };

  const handleAssign = async () => {
    if (!selectedOrder || !assignPartnerId) {
      onNotify?.('Select a partner to assign.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const res = await apiAdmin.assignOrder(selectedOrder.id, assignPartnerId);
      setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? res.order : o)));
      setSelectedOrder(res.order);
      onNotify?.('Partner assigned to order.', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to assign partner.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!selectedOrder) return;
    setBusy(true);
    try {
      const res = await apiAdmin.cancelOrder(
        selectedOrder.id,
        cancelReason.trim() || 'Cancelled by owner'
      );
      setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? res.order : o)));
      setSelectedOrder(res.order);
      onNotify?.('Order cancelled and stock restored.', 'info');
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to cancel order.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header-between">
        <div>
          <h1>Orders</h1>
          <p className="portal-page-subtitle">
            Manage live customer orders, assign partners, and inspect full order timelines.
          </p>
        </div>
        <button type="button" className="btn-ghost btn-sm" onClick={loadData}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Filters Bar */}
      <div className="admin-filters-bar glass">
        <div className="filter-search-wrap">
          <Search size={16} />
          <input
            type="text"
            className="form-input"
            placeholder="Search Order ID, customer, partner…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="form-input filter-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="PENDING_ASSIGNMENT">Pending Assignment</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          className="form-input filter-select"
          value={orderTypeFilter}
          onChange={(e) => {
            setOrderTypeFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Types</option>
          <option value="CUSTOMER">Customer</option>
          <option value="DEALER">Dealer</option>
        </select>
        <input
          type="date"
          className="form-input filter-date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {loading ? (
        <div className="skeleton-list">
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="portal-card glass empty-state-box">
          <h3>No matching orders</h3>
          <p>Orders placed by customers will appear here automatically.</p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="portal-card glass admin-table-desktop">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Items & Qty</th>
                  <th>Total</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Partner</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((o) => {
                  const total = (o.totalAmountPaise ?? 0) / 100;
                  return (
                    <tr key={o.id} onClick={() => openOrderDetail(o)} className="clickable-row">
                      <td>
                        <strong>{o.orderNumber || o.id}</strong>
                      </td>
                      <td>
                        <div>{o.dealerBusinessName || o.customerName || 'Customer'}</div>
                        {o.orderType === 'DEALER' && o.dealerContactName && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{o.dealerContactName}</div>
                        )}
                        <span className={`order-type-badge ${o.orderType === 'DEALER' ? 'dealer' : 'customer'}`}>
                          {o.orderType === 'DEALER' ? 'Dealer' : 'Customer'}
                        </span>
                      </td>
                      <td>
                        {(o.items || []).map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                      </td>
                      <td>
                        <strong>₹{total}</strong>
                      </td>
                      <td>
                        {o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td>
                        <span className={`order-status-pill status-${o.status.toLowerCase()}`}>
                          {o.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>{o.partnerName || <span className="text-muted">Unassigned</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="admin-cards-mobile">
            {paginated.map((o) => {
              const total = (o.totalAmountPaise ?? 0) / 100;
              return (
                <div
                  key={o.id}
                  className="bill-order-card glass"
                  onClick={() => openOrderDetail(o)}
                >
                  <div className="bill-card-top">
                    <strong>{o.orderNumber || o.id}</strong>
                    <span className={`order-status-pill status-${o.status.toLowerCase()}`}>
                      {o.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 6px', fontSize: '0.88rem' }}>
                    {o.dealerBusinessName || o.customerName}
                    {o.orderType === 'DEALER' && o.dealerContactName ? ` (${o.dealerContactName})` : ''} • <strong>₹{total}</strong>
                  </p>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {(o.items || []).map((i) => `${i.quantity}× ${i.productName}`).join(', ')} •{' '}
                    {o.partnerName || 'Unassigned'}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination-bar">
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Prev
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {/* ─── ORDER DETAIL MODAL / SIDE PANEL ─── */}
      {selectedOrder && (
        <div className="portal-modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="portal-modal-card glass" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>Order {selectedOrder.orderNumber || selectedOrder.id}</h2>
                <span className={`order-status-pill status-${selectedOrder.status.toLowerCase()}`}>
                  {selectedOrder.status.replace(/_/g, ' ')}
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

            <div className="detail-info-grid">
              <div>
                <span className="detail-label">
                  {selectedOrder.orderType === 'DEALER' ? 'Dealer' : 'Customer'} & Address
                </span>
                <p>
                  <strong>{selectedOrder.dealerBusinessName || selectedOrder.customerName}</strong>{' '}
                  {selectedOrder.orderType === 'DEALER' && selectedOrder.dealerContactName ? `(${selectedOrder.dealerContactName}) ` : ''}
                  {selectedOrder.customerPhone && (
                    <a href={`tel:${selectedOrder.customerPhone}`} className="inline-tel-link">
                      <Phone size={12} /> {selectedOrder.customerPhone}
                    </a>
                  )}
                </p>
                <p>
                  <MapPin size={13} /> {selectedOrder.deliveryAddress} ({selectedOrder.deliveryArea}) —{' '}
                  {selectedOrder.pincode}
                </p>
                {typeof (selectedOrder.latitude ?? selectedOrder.deliveryLat) === 'number' &&
                  typeof (selectedOrder.longitude ?? selectedOrder.deliveryLng) === 'number' && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <LocationMapPicker
                        latitude={selectedOrder.latitude ?? selectedOrder.deliveryLat}
                        longitude={selectedOrder.longitude ?? selectedOrder.deliveryLng}
                        interactive={false}
                        height={140}
                      />
                    </div>
                  )}
              </div>
              <div>
                <span className="detail-label">Payment & Partner</span>
                <p>
                  Method: <strong>{selectedOrder.payment?.method || selectedOrder.paymentMode || 'COD'}</strong> (
                  {selectedOrder.payment?.status || selectedOrder.paymentStatus || 'PENDING'})
                </p>
                <p>
                  Partner:{' '}
                  <strong>
                    {selectedOrder.partnerName
                      ? `${selectedOrder.partnerName} (${selectedOrder.partnerPhone || ''})`
                      : 'Unassigned'}
                  </strong>
                </p>
              </div>
            </div>

            {/* Items */}
            <div className="bill-table-wrap">
              <table className="bill-items-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.productName}</td>
                      <td>{it.quantity}</td>
                      <td>₹{(it.pricePaise ?? 0) / 100}</td>
                      <td>₹{(it.totalPricePaise ?? 0) / 100}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>
                      <strong>Total</strong>
                    </td>
                    <td>
                      <strong>₹{(selectedOrder.totalAmountPaise ?? 0) / 100}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Timeline */}
            {selectedOrder.timeline && selectedOrder.timeline.length > 0 && (
              <div className="detail-timeline-box">
                <span className="detail-label">Timeline</span>
                <ul className="timeline-list">
                  {selectedOrder.timeline.map((t, idx) => (
                    <li key={idx}>
                      <span className="tl-status">{t.status.replace(/_/g, ' ')}</span>
                      <span className="tl-time">
                        {new Date(t.time).toLocaleString('en-IN')} • {t.actor}
                      </span>
                      {t.note && <span className="tl-note">{t.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Admin Actions: Assign/Reassign Partner & Cancel */}
            {selectedOrder.status !== 'DELIVERED' && selectedOrder.status !== 'CANCELLED' && (
              <div className="admin-order-actions-box">
                <div className="assign-row">
                  <select
                    className="form-input"
                    value={assignPartnerId}
                    onChange={(e) => setAssignPartnerId(e.target.value)}
                  >
                    <option value="">Choose Partner…</option>
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.isOnline ? 'Online' : 'Offline'})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    disabled={busy}
                    onClick={handleAssign}
                  >
                    <UserCheck size={15} /> {selectedOrder.partnerId ? 'Reassign' : 'Assign'}
                  </button>
                </div>

                <div className="cancel-row">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Cancellation reason (optional)"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    disabled={busy}
                    onClick={handleCancel}
                  >
                    <XCircle size={15} /> Cancel Order
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
