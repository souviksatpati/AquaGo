// ═══════════════════════════════════════════
//  AquaGo – Admin Business Reports & Analytics
// ═══════════════════════════════════════════

import { useState, useEffect, useCallback } from 'react';
import { apiAdmin } from '../../services/api';
import type { NotificationType } from '../../types';

interface AdminReportsPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function AdminReportsPage({ onNotify }: AdminReportsPageProps) {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'custom'>('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiAdmin.getReports({
        period,
        startDate: period === 'custom' ? startDate : undefined,
        endDate: period === 'custom' ? endDate : undefined,
      });
      setReport(res.report);
    } catch {
      onNotify('Failed to generate business reports', 'error');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, onNotify]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleDownloadCSV = (table: 'overview' | 'partners' | 'customers' | 'areas') => {
    const q = new URLSearchParams({
      period,
      table,
      ...(period === 'custom' ? { startDate, endDate } : {}),
    }).toString();
    window.open(`http://localhost:5000/api/v1/admin/reports/export?${q}`, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="admin-page-flow print-container">
      {/* ─── HEADER & CONTROLS ─── */}
      <div className="section-header-row no-print">
        <div>
          <h2>Executive Business Reports & Analytics</h2>
          <p className="text-muted">Real-time revenue, order lifecycle, delivery fleet efficiency, and stock consumption</p>
        </div>
        <div className="button-group-row">
          <button className="btn-outline btn-sm" onClick={handlePrint}>
            🖨️ Print Report
          </button>
          <button className="btn-primary btn-sm" onClick={() => handleDownloadCSV('overview')}>
            📥 Export CSV
          </button>
        </div>
      </div>

      {/* Period Selector Tabs */}
      <div className="portal-tabs mt-md no-print">
        <button
          className={`portal-tab-btn ${period === 'today' ? 'active' : ''}`}
          onClick={() => setPeriod('today')}
        >
          Today
        </button>
        <button
          className={`portal-tab-btn ${period === 'week' ? 'active' : ''}`}
          onClick={() => setPeriod('week')}
        >
          Last 7 Days
        </button>
        <button
          className={`portal-tab-btn ${period === 'month' ? 'active' : ''}`}
          onClick={() => setPeriod('month')}
        >
          Last 30 Days
        </button>
        <button
          className={`portal-tab-btn ${period === 'year' ? 'active' : ''}`}
          onClick={() => setPeriod('year')}
        >
          Last 1 Year
        </button>
        <button
          className={`portal-tab-btn ${period === 'custom' ? 'active' : ''}`}
          onClick={() => setPeriod('custom')}
        >
          Custom Date Range
        </button>
      </div>

      {period === 'custom' && (
        <div className="custom-range-row mt-sm no-print">
          <div className="form-group-inline">
            <label>Start Date:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="form-group-inline">
            <label>End Date:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field"
            />
          </div>
          <button className="btn-primary btn-sm" onClick={fetchReport}>
            Apply Range
          </button>
        </div>
      )}

      {loading ? (
        <div className="loading-container" style={{ padding: '4rem 0' }}>
          <div className="spin-ring"></div>
          <p className="mt-sm text-muted">Aggregating report metrics…</p>
        </div>
      ) : report ? (
        <div className="reports-content mt-lg">
          {/* ─── SUMMARY TILES ─── */}
          <div className="admin-stats-grid">
            <div className="admin-stat-card glass">
              <span className="stat-label">Total Revenue</span>
              <strong className="stat-val text-primary">₹{report.totalRevenue.toLocaleString()}</strong>
              <small className="text-muted">AOV: ₹{report.averageOrderValue}</small>
            </div>
            <div className="admin-stat-card glass">
              <span className="stat-label">Delivered Orders</span>
              <strong className="stat-val text-success">{report.completedDeliveries}</strong>
              <small className="text-muted">Out of {report.totalOrders} total booked</small>
            </div>
            <div className="admin-stat-card glass">
              <span className="stat-label">Jars Delivered</span>
              <strong className="stat-val text-cyan">{report.jarsDeliveredBySize.total}</strong>
              <small className="text-muted">20L: {report.jarsDeliveredBySize['20L']} | 10L: {report.jarsDeliveredBySize['10L']}</small>
            </div>
            <div className="admin-stat-card glass">
              <span className="stat-label">Cancellations & Failed</span>
              <strong className="stat-val text-danger">{report.cancellations + report.failedDeliveries}</strong>
              <small className="text-muted">{report.cancellations} cancelled, {report.failedDeliveries} failed</small>
            </div>
          </div>

          {/* ─── CHARTS & VISUAL BREAKDOWNS ─── */}
          <div className="reports-two-col-grid mt-lg">
            {/* Jars Size Breakdown Bar */}
            <div className="admin-table-card glass">
              <h3>Volume Delivered by Jar Size</h3>
              <div className="bar-visual-container mt-md">
                <div className="bar-group">
                  <div className="bar-label-row">
                    <span>20L Commercial Jars</span>
                    <strong>{report.jarsDeliveredBySize['20L']} jars</strong>
                  </div>
                  <div className="progress-bar-bg">
                    <div
                      className="progress-bar-fill"
                      style={{
                        width: `${report.jarsDeliveredBySize.total > 0 ? (report.jarsDeliveredBySize['20L'] / report.jarsDeliveredBySize.total) * 100 : 0}%`,
                        background: 'linear-gradient(90deg, #0055cc, #00c8ff)',
                      }}
                    ></div>
                  </div>
                </div>

                <div className="bar-group mt-sm">
                  <div className="bar-label-row">
                    <span>10L Compact Jars</span>
                    <strong>{report.jarsDeliveredBySize['10L']} jars</strong>
                  </div>
                  <div className="progress-bar-bg">
                    <div
                      className="progress-bar-fill"
                      style={{
                        width: `${report.jarsDeliveredBySize.total > 0 ? (report.jarsDeliveredBySize['10L'] / report.jarsDeliveredBySize.total) * 100 : 0}%`,
                        background: 'linear-gradient(90deg, #00a3d4, #00e5b0)',
                      }}
                    ></div>
                  </div>
                </div>

                <div className="bar-group mt-sm">
                  <div className="bar-label-row">
                    <span>5L Handy Bottles</span>
                    <strong>{report.jarsDeliveredBySize['5L']} bottles</strong>
                  </div>
                  <div className="progress-bar-bg">
                    <div
                      className="progress-bar-fill"
                      style={{
                        width: `${report.jarsDeliveredBySize.total > 0 ? (report.jarsDeliveredBySize['5L'] / report.jarsDeliveredBySize.total) * 100 : 0}%`,
                        background: 'linear-gradient(90deg, #aa3bff, #00c8ff)',
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Method Distribution */}
            <div className="admin-table-card glass">
              <h3>Revenue by Payment Channel</h3>
              <div className="payment-pills-row mt-md">
                <div className="payment-summary-chip">
                  <span className="pay-tag">💵 Cash on Delivery (COD)</span>
                  <strong>₹{report.revenueByPaymentMethod.cod.toLocaleString()}</strong>
                </div>
                <div className="payment-summary-chip">
                  <span className="pay-tag">📱 UPI / QR</span>
                  <strong>₹{report.revenueByPaymentMethod.upi.toLocaleString()}</strong>
                </div>
                <div className="payment-summary-chip">
                  <span className="pay-tag">💳 Cards / Netbanking</span>
                  <strong>₹{report.revenueByPaymentMethod.card.toLocaleString()}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* ─── PARTNER FLEET EFFICIENCY ─── */}
          <div className="admin-table-card glass mt-lg">
            <div className="table-header-row">
              <h3>Delivery Partner Performance</h3>
              <button
                className="btn-outline btn-xs no-print"
                onClick={() => handleDownloadCSV('partners')}
              >
                📥 Export Partners CSV
              </button>
            </div>
            <div className="table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Partner</th>
                    <th>Vehicle</th>
                    <th>Completed Deliveries</th>
                    <th>Commission Earned</th>
                    <th>Cash Pending</th>
                    <th>Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {report.partnerPerformance.map((p: any) => (
                    <tr key={p.partnerId}>
                      <td>
                        <strong>{p.name}</strong>
                        <br />
                        <small className="text-muted">{p.phone}</small>
                      </td>
                      <td>
                        <span className="badge-pill">{p.vehicleType?.toUpperCase()}</span>
                      </td>
                      <td>
                        <strong>{p.completedDeliveries}</strong>
                      </td>
                      <td>
                        <strong className="text-primary">₹{p.earnings.toLocaleString()}</strong>
                      </td>
                      <td>
                        <strong className="text-danger">₹{p.cashPending.toLocaleString()}</strong>
                      </td>
                      <td>⭐ {p.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ─── ORDERS BY AREA & TOP CUSTOMERS ─── */}
          <div className="reports-two-col-grid mt-lg">
            {/* Orders by Area */}
            <div className="admin-table-card glass">
              <div className="table-header-row">
                <h3>Demand by Neighborhood Area</h3>
                <button
                  className="btn-outline btn-xs no-print"
                  onClick={() => handleDownloadCSV('areas')}
                >
                  📥 Export Areas
                </button>
              </div>
              <div className="table-responsive">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Area</th>
                      <th>Orders</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.ordersByArea.map((a: any) => (
                      <tr key={a.area}>
                        <td><strong>{a.area}</strong></td>
                        <td>{a.count}</td>
                        <td>₹{a.revenue.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top Customers */}
            <div className="admin-table-card glass">
              <div className="table-header-row">
                <h3>High-Volume Customers</h3>
                <button
                  className="btn-outline btn-xs no-print"
                  onClick={() => handleDownloadCSV('customers')}
                >
                  📥 Export Customers
                </button>
              </div>
              <div className="table-responsive">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Orders</th>
                      <th>Total Spend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topCustomers.map((c: any) => (
                      <tr key={c.customerId}>
                        <td>
                          <strong>{c.name}</strong>
                          <br />
                          <small className="text-muted">{c.phone}</small>
                        </td>
                        <td>{c.ordersCount}</td>
                        <td><strong>₹{c.totalSpent.toLocaleString()}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
