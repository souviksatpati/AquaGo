// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Operations Overview (Real PostgreSQL Stats + Charts)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  Bell,
  UserCheck,
  XCircle,
  Clock,
  TrendingUp,
  BarChart3,
  PieChart,
} from 'lucide-react';
import { apiAdmin } from '../../services/api';
import DateRangeFilterBar, { useUrlDateRange } from '../../components/admin/DateRangeFilterBar';
import { Button, PageHeader } from '../../components/ui';
import type { Order, PartnerUser, NotificationType } from '../../types';

interface AdminDashboardProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function AdminDashboard({ onNotify }: AdminDashboardProps) {
  const [dateRange, setDateRange] = useUrlDateRange();
  const [stats, setStats] = useState<any>(null);
  const [rangeSummary, setRangeSummary] = useState<any>(null);
  const [needsActionOrders, setNeedsActionOrders] = useState<Order[]>([]);
  const [availablePartners, setAvailablePartners] = useState<PartnerUser[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [selectedPartners, setSelectedPartners] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [newOrderAlert, setNewOrderAlert] = useState(false);

  const prevCountRef = useRef<number | null>(null);

  const fetchOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [res, repRes] = await Promise.all([
          apiAdmin.getDashboard(),
          apiAdmin.getReportSummary({
            range: dateRange.range,
            from: dateRange.range === 'custom' ? dateRange.from : undefined,
            to: dateRange.range === 'custom' ? dateRange.to : undefined,
          }),
        ]);
        const s = res.stats || {};
        setStats(s);
        setRangeSummary(repRes?.totals || null);
        setNeedsActionOrders(res.needsActionOrders || []);
        setAvailablePartners(res.availablePartners || []);

        const currentTotal = s.ordersPlaced ?? 0;
        if (prevCountRef.current !== null && currentTotal > prevCountRef.current) {
          setNewOrderAlert(true);
          onNotify?.('New customer order received!', 'info');
        }
        prevCountRef.current = currentTotal;
      } catch (err: any) {
        if (!silent) onNotify?.(err.message || 'Failed to load dashboard.', 'error');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [dateRange.range, dateRange.from, dateRange.to, onNotify]
  );

  // Auto-refresh every 10 seconds
  useEffect(() => {
    fetchOverview(false);
    const interval = setInterval(() => fetchOverview(true), 10000);
    return () => clearInterval(interval);
  }, [fetchOverview]);

  const handleAssignPartner = async (orderId: string) => {
    const partnerId = selectedPartners[orderId];
    if (!partnerId) {
      onNotify?.('Please select a delivery partner first.', 'warning');
      return;
    }
    setActionBusyId(orderId);
    try {
      await apiAdmin.assignOrder(orderId, partnerId);
      onNotify?.('Order assigned to partner.', 'success');
      await fetchOverview(true);
    } catch (err: any) {
      onNotify?.(err.message || 'Assignment failed.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setActionBusyId(orderId);
    try {
      await apiAdmin.cancelOrder(orderId, 'Cancelled from Needs Action queue by Owner');
      onNotify?.('Order cancelled and stock restored.', 'info');
      await fetchOverview(true);
    } catch (err: any) {
      onNotify?.(err.message || 'Cancellation failed.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleKeepWaiting = (orderId: string) => {
    setDismissedIds((prev) => new Set(prev).add(orderId));
    onNotify?.('Order kept in waiting queue.', 'info');
  };

  const visibleNeedsAction = needsActionOrders.filter((o) => !dismissedIds.has(o.id));
  const charts = stats?.charts || { daily: [], statusSplit: [], productSales: [] };
  const maxDailyOrders = Math.max(1, ...charts.daily.map((d: any) => d.orders || 0));
  const maxDailyRev = Math.max(1, ...charts.daily.map((d: any) => d.revenueINR || 0));
  const totalStatusCount = Math.max(
    1,
    charts.statusSplit.reduce((sum: number, s: any) => sum + (s.count || 0), 0)
  );

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title="Operations Overview"
        subtitle="Live business metrics in Asia/Kolkata timezone. Auto-refreshes every 10s."
        actions={
          <Button
            variant="secondary"
            size="sm"
            responsiveIconOnly
            leftIcon={<RefreshCw size={15} />}
            onClick={() => {
              setNewOrderAlert(false);
              fetchOverview(false);
            }}
          >
            Refresh
          </Button>
        }
      />

      <DateRangeFilterBar value={dateRange} onChange={setDateRange} />

      {newOrderAlert && (
        <div
          className="partner-new-alert"
          role="alert"
          onClick={() => setNewOrderAlert(false)}
        >
          <Bell size={18} />
          <span>New order arrived! Dashboard numbers have been updated.</span>
        </div>
      )}

      {/* ─── STAT CARDS FOR TODAY & PIPELINE ─── */}
      {loading && !stats ? (
        <div className="admin-kpi-grid">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="skeleton-row" />
          ))}
        </div>
      ) : (
        <div className="admin-kpi-grid">
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Orders Placed (by order date)</span>
            <strong className="kpi-value">{rangeSummary?.totalOrders ?? stats?.ordersToday ?? 0}</strong>
          </div>
          <div className={`admin-kpi-card glass ${(stats?.pendingAssignmentCount ?? 0) > 0 ? 'kpi-alert' : ''}`}>
            <span className="kpi-label">Needs Action (Pending)</span>
            <strong className="kpi-value">{stats?.pendingAssignmentCount ?? 0}</strong>
          </div>
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Delivered (by delivery)</span>
            <strong className="kpi-value">{rangeSummary?.deliveredOrders ?? stats?.deliveredToday ?? 0}</strong>
          </div>
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Cancelled (by order date)</span>
            <strong className="kpi-value">{rangeSummary?.cancelledOrders ?? stats?.cancelledCount ?? 0}</strong>
          </div>
          <div className="admin-kpi-card glass kpi-highlight">
            <span className="kpi-label">Total Revenue (delivered only)</span>
            <strong className="kpi-value">
              ₹{((rangeSummary?.revenuePaise ?? (stats?.todayRevenueINR ?? 0) * 100) / 100).toFixed(0)}
            </strong>
          </div>
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Payments Collected</span>
            <strong className="kpi-value">
              ₹{((rangeSummary?.collectedPaise ?? stats?.paymentsCollectedPaise ?? 0) / 100).toFixed(0)}
            </strong>
          </div>
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Outstanding COD</span>
            <strong className="kpi-value">
              ₹{((rangeSummary?.outstandingCodPaise ?? stats?.outstandingCODPaise ?? 0) / 100).toFixed(0)}
            </strong>
          </div>
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Customer vs Dealer Rev</span>
            <strong className="kpi-value" style={{ fontSize: '1.05rem' }}>
              ₹{((rangeSummary?.customerRevenuePaise ?? 0) / 100).toFixed(0)} / ₹
              {((rangeSummary?.dealerRevenuePaise ?? 0) / 100).toFixed(0)}
            </strong>
          </div>
          <div className="admin-kpi-card glass">
            <span className="kpi-label">Active Partners (live)</span>
            <strong className="kpi-value">{stats?.activePartnersCount ?? 0}</strong>
          </div>
          <div className={`admin-kpi-card glass ${(stats?.lowStockAlertsCount ?? 0) > 0 ? 'kpi-warn' : ''}`}>
            <span className="kpi-label">Low-Stock Alerts (live)</span>
            <strong className="kpi-value">{stats?.lowStockAlertsCount ?? 0}</strong>
          </div>
        </div>
      )}

      {/* ─── NEEDS ACTION PANEL ─── */}
      <section className="portal-card glass" style={{ marginTop: '1.25rem' }}>
        <div className="portal-card-head-between">
          <div className="portal-card-head">
            <AlertTriangle size={18} className="text-amber-500" />
            <h2>Needs Action Queue ({visibleNeedsAction.length})</h2>
          </div>
        </div>

        {visibleNeedsAction.length === 0 ? (
          <div className="empty-state-box">
            <UserCheck size={32} className="text-emerald-500" />
            <p>All orders are assigned! No unassigned orders waiting.</p>
          </div>
        ) : (
          <div className="needs-action-list">
            {visibleNeedsAction.map((order) => {
              const amount = (order.totalAmountPaise ?? 0) / 100;
              const isBusy = actionBusyId === order.id;
              return (
                <div key={order.id} className="needs-action-item">
                  <div className="na-info">
                    <strong>
                      {order.orderNumber || order.id} • ₹{amount}
                    </strong>
                    <span>
                      {order.customerName} ({order.customerPhone}) — {order.deliveryAddress} ({order.pincode})
                    </span>
                    <span className="na-items">
                      {(order.items || []).map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                    </span>
                  </div>

                  <div className="na-controls">
                    <select
                      className="form-input na-select"
                      value={selectedPartners[order.id] || ''}
                      onChange={(e) =>
                        setSelectedPartners((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                    >
                      <option value="">Select partner…</option>
                      {availablePartners.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.isOnline ? 'Online' : 'Offline'})
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleAssignPartner(order.id)}
                    >
                      Assign
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<Clock size={14} />}
                      onClick={() => handleKeepWaiting(order.id)}
                    >
                      Keep Waiting
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<XCircle size={14} />}
                      onClick={() => handleCancelOrder(order.id)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ─── REAL DATA CHARTS ─── */}
      <div className="admin-charts-grid" style={{ marginTop: '1.25rem' }}>
        {/* Orders Per Day */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <BarChart3 size={18} className="text-sky-500" />
            <h2>Orders Per Day (Last 7 Days)</h2>
          </div>
          {charts.daily.every((d: any) => d.orders === 0) ? (
            <div className="empty-state-box">
              <p>No order data recorded in the last 7 days.</p>
            </div>
          ) : (
            <div className="simple-bar-chart">
              {charts.daily.map((d: any) => (
                <div key={d.date} className="bar-col">
                  <span className="bar-val">{d.orders}</span>
                  <div
                    className="bar-fill"
                    style={{ height: `${Math.max(6, (d.orders / maxDailyOrders) * 100)}%` }}
                  />
                  <span className="bar-label">{d.date.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Revenue Per Day */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <TrendingUp size={18} className="text-emerald-500" />
            <h2>Revenue Per Day (Delivered)</h2>
          </div>
          {charts.daily.every((d: any) => d.revenueINR === 0) ? (
            <div className="empty-state-box">
              <p>No delivered revenue in the last 7 days yet.</p>
            </div>
          ) : (
            <div className="simple-bar-chart">
              {charts.daily.map((d: any) => (
                <div key={d.date} className="bar-col">
                  <span className="bar-val">₹{d.revenueINR}</span>
                  <div
                    className="bar-fill rev"
                    style={{ height: `${Math.max(6, (d.revenueINR / maxDailyRev) * 100)}%` }}
                  />
                  <span className="bar-label">{d.date.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Order Status Split */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <PieChart size={18} className="text-sky-500" />
            <h2>Order Status Split</h2>
          </div>
          {(stats?.ordersPlaced ?? 0) === 0 ? (
            <div className="empty-state-box">
              <p>No orders placed yet.</p>
            </div>
          ) : (
            <div className="status-split-list">
              {charts.statusSplit.map((s: any) => {
                const pct = Math.round((s.count / totalStatusCount) * 100);
                return (
                  <div key={s.status} className="split-row">
                    <div className="split-label-row">
                      <span>{s.status.replace(/_/g, ' ')}</span>
                      <strong>
                        {s.count} ({pct}%)
                      </strong>
                    </div>
                    <div className="split-track">
                      <div className="split-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Product Sales */}
        <section className="portal-card glass">
          <div className="portal-card-head">
            <BarChart3 size={18} className="text-sky-500" />
            <h2>Product Sales</h2>
          </div>
          {charts.productSales.length === 0 ? (
            <div className="empty-state-box">
              <p>No product sales recorded yet.</p>
            </div>
          ) : (
            <div className="status-split-list">
              {charts.productSales.map((p: any) => (
                <div key={p.productName} className="prod-sale-row">
                  <strong>{p.productName}</strong>
                  <span>
                    {p.quantity} units • ₹{p.revenueINR} delivered
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
