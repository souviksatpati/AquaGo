// ═══════════════════════════════════════════
//  AquaGo – Immutable Audit Log & Security Trail
// ═══════════════════════════════════════════

import { useState, useEffect, useCallback } from 'react';
import { apiAdmin } from '../../services/api';
import type { AuditLog, NotificationType } from '../../types';
import Modal from '../../components/Modal';

interface AdminAuditPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function AdminAuditPage({ onNotify }: AdminAuditPageProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;

  // Detail Modal for inspection
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiAdmin.getAuditLogs({
        search: search || undefined,
        entityType: entityType || undefined,
        action: action || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        limit: pageSize,
        offset: page * pageSize,
      });
      setLogs(res.logs);
      setTotal(res.total);
    } catch {
      onNotify('Failed to retrieve system audit logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, entityType, action, startDate, endDate, page, onNotify]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div className="admin-page-flow">
      {/* ─── HEADER ─── */}
      <div className="section-header-row">
        <div>
          <h2>System Audit Trail & Compliance</h2>
          <p className="text-muted">
            Append-only, immutable activity log recording all administrative modifications and security events
          </p>
        </div>
        <div className="badge-pill badge-success" style={{ padding: '6px 14px' }}>
          🔒 Append-Only Immutable Store
        </div>
      </div>

      {/* ─── FILTERS TOOLBAR ─── */}
      <div className="admin-table-card glass mt-lg">
        <div className="filters-toolbar-grid">
          <input
            type="text"
            placeholder="Search action, details, admin email, target ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field"
          />
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            className="select-field"
          >
            <option value="">All Entity Types</option>
            <option value="stock">Stock & Inventory</option>
            <option value="partner">Delivery Partners</option>
            <option value="order">Orders</option>
            <option value="customer">Customers</option>
            <option value="settings">System Settings</option>
            <option value="user">User Accounts</option>
          </select>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="select-field"
          >
            <option value="">All Actions</option>
            <option value="STOCK_ADDED">STOCK_ADDED</option>
            <option value="STOCK_ADJUSTED">STOCK_ADJUSTED</option>
            <option value="STOCK_ISSUED_PARTNER">STOCK_ISSUED_PARTNER</option>
            <option value="EMPTIES_RECEIVED">EMPTIES_RECEIVED</option>
            <option value="EMPTIES_REFILLED">EMPTIES_REFILLED</option>
            <option value="STOCK_DAMAGED">STOCK_DAMAGED</option>
            <option value="PARTNER_APPROVED">PARTNER_APPROVED</option>
            <option value="PARTNER_SUSPENDED">PARTNER_SUSPENDED</option>
            <option value="ORDER_ASSIGNED">ORDER_ASSIGNED</option>
            <option value="ORDER_CANCELLED">ORDER_CANCELLED</option>
            <option value="SETTINGS_UPDATED">SETTINGS_UPDATED</option>
            <option value="CUSTOMER_BLOCKED">CUSTOMER_BLOCKED</option>
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field"
            title="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field"
            title="End Date"
          />
        </div>

        {/* ─── TABLE ─── */}
        {loading ? (
          <div className="loading-container" style={{ padding: '4rem 0' }}>
            <div className="spin-ring"></div>
            <p className="mt-sm text-muted">Reading immutable audit records…</p>
          </div>
        ) : (
          <div className="table-responsive mt-md">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Target Entity</th>
                  <th>Description</th>
                  <th>Performed By</th>
                  <th>IP Address</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-muted" style={{ padding: '3rem 0' }}>
                      No audit records found matching the specified filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <small>
                          {new Date(log.timestamp).toLocaleDateString()}{' '}
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </small>
                      </td>
                      <td>
                        <span className="status-pill status-assigned" style={{ fontSize: '0.75rem' }}>
                          {log.action}
                        </span>
                      </td>
                      <td>
                        <strong className="text-capitalize">{log.entityType}</strong>
                        <br />
                        <small className="text-muted">{log.entityId}</small>
                      </td>
                      <td>
                        <span>{log.details}</span>
                      </td>
                      <td>
                        <small>{log.performedBy}</small>
                      </td>
                      <td>
                        <small className="text-muted">{log.ipAddress || '127.0.0.1'}</small>
                      </td>
                      <td>
                        <button
                          className="btn-outline btn-xs"
                          onClick={() => setSelectedLog(log)}
                        >
                          👁️ View Delta
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ─── PAGINATION ─── */}
        <div className="pagination-row mt-md">
          <span className="text-muted small">
            Showing {logs.length} of {total} audit records
          </span>
          <div className="button-group-row">
            <button
              className="btn-outline btn-xs"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              &larr; Previous
            </button>
            <span className="page-indicator">Page {page + 1}</span>
            <button
              className="btn-outline btn-xs"
              disabled={(page + 1) * pageSize >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* ─── DELTA / INSPECTION MODAL ─── */}
      {selectedLog && (
        <Modal
          isOpen={true}
          title={`Audit Record: ${selectedLog.action}`}
          onClose={() => setSelectedLog(null)}
        >
          <div className="audit-detail-modal">
            <p className="mb-md">
              <strong>Event Details:</strong> {selectedLog.details}
            </p>
            <div className="audit-meta-grid mb-md">
              <div>
                <small className="text-muted d-block">Log ID</small>
                <code>{selectedLog.id}</code>
              </div>
              <div>
                <small className="text-muted d-block">Timestamp</small>
                <span>{new Date(selectedLog.timestamp).toLocaleString()}</span>
              </div>
              <div>
                <small className="text-muted d-block">Actor Email</small>
                <span>{selectedLog.performedBy}</span>
              </div>
              <div>
                <small className="text-muted d-block">Client IP</small>
                <span>{selectedLog.ipAddress || 'Localhost (Internal)'}</span>
              </div>
            </div>

            {/* Before vs After JSON Preview */}
            <div className="audit-delta-box">
              {selectedLog.oldValue !== undefined && (
                <div className="delta-pane">
                  <span className="delta-tag text-danger">Previous State (Old)</span>
                  <pre className="code-block-preview">{JSON.stringify(selectedLog.oldValue, null, 2)}</pre>
                </div>
              )}
              {selectedLog.newValue !== undefined && (
                <div className="delta-pane">
                  <span className="delta-tag text-success">New State (Applied)</span>
                  <pre className="code-block-preview">{JSON.stringify(selectedLog.newValue, null, 2)}</pre>
                </div>
              )}
              {selectedLog.oldValue === undefined && selectedLog.newValue === undefined && (
                <p className="text-muted small">No granular object diff was attached for this operational event.</p>
              )}
            </div>

            <div className="d-flex justify-end mt-lg">
              <button className="btn-primary btn-sm" onClick={() => setSelectedLog(null)}>
                Close Inspector
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
