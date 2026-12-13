// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Payments & Bills (Date-Range Reports + Invoice Modal)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, Search, X, FileText } from 'lucide-react';
import { apiAdmin } from '../../services/api';
import DateRangeFilterBar, { useUrlDateRange } from '../../components/admin/DateRangeFilterBar';
import { Button, PageHeader } from '../../components/ui';
import type { Order, NotificationType } from '../../types';

interface AdminBillsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

const PAGE_SIZE = 15;

export default function AdminBillsPage({ onNotify }: AdminBillsPageProps) {
  const [dateRange, setDateRange] = useUrlDateRange();
  const [summary, setSummary] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, ordRes] = await Promise.all([
        apiAdmin.getReportSummary({
          range: dateRange.range,
          from: dateRange.range === 'custom' ? dateRange.from : undefined,
          to: dateRange.range === 'custom' ? dateRange.to : undefined,
        }),
        apiAdmin.getReportOrders({
          range: dateRange.range,
          from: dateRange.range === 'custom' ? dateRange.from : undefined,
          to: dateRange.range === 'custom' ? dateRange.to : undefined,
          page: 1,
          limit: 100,
        }),
      ]);
      setSummary(sumRes?.totals || {});
      setOrders(ordRes?.orders || []);
      setPage(1);
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to load financial records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [dateRange.range, dateRange.from, dateRange.to, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    if (!search.trim()) return orders;
    const q = search.toLowerCase();
    return orders.filter(
      (o) =>
        (o.orderNumber || o.id).toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.partnerName || '').toLowerCase().includes(q)
    );
  }, [orders, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title="Payments & Bills"
        subtitle="Date-filtered financial summary and order ledger (revenue counts delivered orders only)."
        actions={
          <Button
            variant="secondary"
            size="sm"
            responsiveIconOnly
            className="no-print"
            leftIcon={<RefreshCw size={15} />}
            onClick={loadData}
          >
            Refresh
          </Button>
        }
      />

      <DateRangeFilterBar value={dateRange} onChange={setDateRange} />

      {/* Summary Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card glass kpi-highlight">
          <span className="kpi-label">Total Revenue (Delivered)</span>
          <strong className="kpi-value">₹{((summary?.revenuePaise ?? 0) / 100).toFixed(0)}</strong>
        </div>
        <div className="admin-kpi-card glass">
          <span className="kpi-label">Payments Collected</span>
          <strong className="kpi-value">₹{((summary?.collectedPaise ?? 0) / 100).toFixed(0)}</strong>
        </div>
        <div className="admin-kpi-card glass">
          <span className="kpi-label">Outstanding COD</span>
          <strong className="kpi-value">₹{((summary?.outstandingCodPaise ?? 0) / 100).toFixed(0)}</strong>
        </div>
        <div className="admin-kpi-card glass">
          <span className="kpi-label">Delivered Orders</span>
          <strong className="kpi-value">{summary?.deliveredOrders ?? 0}</strong>
        </div>
        <div className="admin-kpi-card glass">
          <span className="kpi-label">Customer Revenue</span>
          <strong className="kpi-value">₹{((summary?.customerRevenuePaise ?? 0) / 100).toFixed(0)}</strong>
        </div>
        <div className="admin-kpi-card glass">
          <span className="kpi-label">Dealer Revenue</span>
          <strong className="kpi-value">₹{((summary?.dealerRevenuePaise ?? 0) / 100).toFixed(0)}</strong>
        </div>
      </div>

      {/* Order-Wise Financial Table */}
      <section className="portal-card glass" style={{ marginTop: '1.25rem' }}>
        <div className="portal-card-head-between">
          <h2>Order-Wise Financial Ledger</h2>
          <div className="admin-search-box">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search order ID, buyer, partner…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {loading ? (
          <div className="skeleton-row" />
        ) : paginated.length === 0 ? (
          <div className="empty-state-box">
            <p>No orders found for the selected date range.</p>
          </div>
        ) : (
          <>
            <div className="bill-table-wrap desktop-table-only">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Who Ordered</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Delivery Partner</th>
                    <th>Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((o) => {
                    const amount = (o.totalAmountPaise ?? 0) / 100;
                    const payStatus = o.payment?.status || o.paymentStatus || 'PENDING';
                    const isDealer = o.orderType === 'DEALER';
                    return (
                      <tr key={o.id}>
                        <td><strong>{o.orderNumber || o.id}</strong></td>
                        <td>{o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                        <td>
                          <div>{o.dealerBusinessName || o.customerName || 'Customer'}</div>
                          {o.orderType === 'DEALER' && o.dealerContactName && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{o.dealerContactName}</div>
                          )}
                          <span className={`order-type-badge ${isDealer ? 'dealer' : 'customer'}`}>
                            {isDealer ? 'Dealer' : 'Customer'}
                          </span>
                        </td>
                        <td>{(o.items || []).map((i) => `${i.productName} ×${i.quantity}`).join(', ')}</td>
                        <td><strong>₹{amount.toFixed(0)}</strong></td>
                        <td>
                          <span className={`stock-pill ${payStatus === 'PAID' ? 'ok' : payStatus === 'FAILED' ? 'out' : 'low'}`}>
                            {payStatus}
                          </span>
                        </td>
                        <td>{String(o.status).replace(/_/g, ' ')}</td>
                        <td>{o.partnerName || 'Unassigned'}</td>
                        <td>
                          <Button variant="secondary" size="sm" leftIcon={<FileText size={13} />} onClick={() => setSelectedOrder(o)}>
                            Invoice
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="mobile-cards-only">
              {paginated.map((o) => {
                const amount = (o.totalAmountPaise ?? 0) / 100;
                const payStatus = o.payment?.status || o.paymentStatus || 'PENDING';
                const isDealer = o.orderType === 'DEALER';
                return (
                  <article key={o.id} className="admin-mobile-card">
                    <div className="amc-row">
                      <strong>{o.orderNumber || o.id}</strong>
                      <span className={`order-type-badge ${isDealer ? 'dealer' : 'customer'}`}>
                        {isDealer ? 'Dealer' : 'Customer'}
                      </span>
                    </div>
                    <div className="amc-sub">
                      {o.dealerBusinessName || o.customerName || 'Customer'}
                      {isDealer && o.dealerContactName ? ` (${o.dealerContactName})` : ''} • {o.partnerName || 'Unassigned'}
                    </div>
                    <div className="amc-items">{(o.items || []).map((i) => `${i.productName} ×${i.quantity}`).join(', ')}</div>
                    <div className="amc-row">
                      <strong>₹{amount.toFixed(0)} ({payStatus})</strong>
                      <Button variant="secondary" size="sm" leftIcon={<FileText size={13} />} onClick={() => setSelectedOrder(o)}>
                        Invoice
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="pagination-row">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <span>Page {page} of {totalPages}</span>
                <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Per-Order Invoice Modal */}
      {selectedOrder && (
        <div className="portal-modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="portal-modal-card glass printable-bill-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head no-print">
              <h2>Invoice — {selectedOrder.orderNumber || selectedOrder.id}</h2>
              <Button variant="icon" size="sm" onClick={() => setSelectedOrder(null)} aria-label="Close">
                <X size={18} />
              </Button>
            </div>

            <div className="detail-info-grid">
              <div>
                <span className="detail-label">Billed To ({selectedOrder.orderType || 'CUSTOMER'})</span>
                <p>
                  <strong>{selectedOrder.dealerBusinessName || selectedOrder.customerName}</strong>{' '}
                  {selectedOrder.orderType === 'DEALER' && selectedOrder.dealerContactName ? `(${selectedOrder.dealerContactName}) ` : ''}
                  ({selectedOrder.customerPhone})
                  <br />
                  {selectedOrder.deliveryAddress}, {selectedOrder.deliveryArea} — {selectedOrder.pincode}
                </p>
              </div>
              <div>
                <span className="detail-label">Payment & Partner</span>
                <p>
                  Method: <strong>{selectedOrder.payment?.method || 'COD'}</strong>
                  <br />
                  Status: <strong>{selectedOrder.payment?.status || 'PENDING'}</strong>
                  <br />
                  Partner: <strong>{selectedOrder.partnerName || 'Unassigned'}</strong>
                </p>
              </div>
            </div>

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
                  {(selectedOrder.items || []).map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.productName}</td>
                      <td>{it.quantity}</td>
                      <td>₹{((it.pricePaise ?? 0) / 100).toFixed(0)}</td>
                      <td>₹{((it.totalPricePaise ?? 0) / 100).toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bill-total-row">
              <span>Total Amount</span>
              <strong>₹{((selectedOrder.totalAmountPaise ?? 0) / 100).toFixed(0)}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
