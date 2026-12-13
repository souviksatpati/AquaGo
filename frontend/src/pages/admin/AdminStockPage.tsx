// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Inventory & Stocks (Warehouse System)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, useMemo, type FormEvent } from 'react';
import { RefreshCw, Plus, Minus, Sliders, Search, Droplets } from 'lucide-react';
import { apiAdmin } from '../../services/api';
import { Button, PageHeader } from '../../components/ui';
import type { Product, StockMovement, NotificationType } from '../../types';

interface AdminStockPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function AdminStockPage({ onNotify }: AdminStockPageProps) {
  const [inventory, setInventory] = useState<
    Array<{
      productId: string;
      productName: string;
      size?: string;
      quantity: number;
      minStock: number;
      status: 'ok' | 'low' | 'out';
      updatedAt: string;
    }>
  >([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [adjustModal, setAdjustModal] = useState<{
    productId: string;
    productName: string;
    mode: 'add' | 'remove' | 'adjust';
  } | null>(null);
  const [qtyInput, setQtyInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Movement history filters
  const [movSearch, setMovSearch] = useState('');
  const [movTypeFilter, setMovTypeFilter] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stockRes, prodRes, movRes] = await Promise.all([
        apiAdmin.getStockSummary(),
        apiAdmin.getProducts(),
        apiAdmin.getMovements({ limit: 100 }),
      ]);
      setInventory(stockRes.inventory || []);
      setProducts(prodRes.products || []);
      setMovements(movRes.movements || []);
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to load inventory.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = useMemo(() => {
    const totalProducts = inventory.length;
    const totalAvailable = inventory.reduce((s, i) => s + i.quantity, 0);
    const lowStock = inventory.filter((i) => i.status === 'low').length;
    const outOfStock = inventory.filter((i) => i.status === 'out').length;
    return { totalProducts, totalAvailable, lowStock, outOfStock };
  }, [inventory]);

  const getProductImage = (productId: string) =>
    products.find((p) => p.id === productId)?.imageUrl;

  const openAdjust = (
    productId: string,
    productName: string,
    mode: 'add' | 'remove' | 'adjust'
  ) => {
    setAdjustModal({ productId, productName, mode });
    setQtyInput('');
    setReasonInput(mode === 'add' ? 'Warehouse restock' : mode === 'remove' ? 'Damaged / removed' : '');
  };

  const handleAdjustSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustModal) return;
    const num = parseInt(qtyInput, 10);
    if (isNaN(num) || num === 0) {
      onNotify?.('Enter a non-zero quantity.', 'warning');
      return;
    }
    if (!reasonInput.trim()) {
      onNotify?.('Reason is required for stock changes.', 'warning');
      return;
    }
    const change =
      adjustModal.mode === 'add'
        ? Math.abs(num)
        : adjustModal.mode === 'remove'
          ? -Math.abs(num)
          : num;

    setSubmitting(true);
    try {
      await apiAdmin.adjustProductStock(adjustModal.productId, change, reasonInput.trim());
      onNotify?.('Stock updated successfully.', 'success');
      setAdjustModal(null);
      await loadData();
    } catch (err: any) {
      onNotify?.(err.message || 'Stock update rejected.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (movTypeFilter && m.type !== movTypeFilter) return false;
      if (movSearch.trim()) {
        const q = movSearch.toLowerCase();
        const prodName = products.find((p) => p.id === m.productId)?.name || m.productId;
        const hit =
          prodName.toLowerCase().includes(q) ||
          (m.reason || '').toLowerCase().includes(q) ||
          (m.actor || '').toLowerCase().includes(q) ||
          (m.orderId || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [movements, movTypeFilter, movSearch, products]);

  return (
    <div className="portal-page-wrap">
      <PageHeader
        title="Inventory & Stocks"
        subtitle="Warehouse stock levels and immutable PostgreSQL movement ledger."
        actions={
          <Button variant="secondary" size="sm" responsiveIconOnly leftIcon={<RefreshCw size={15} />} onClick={loadData}>
            Refresh
          </Button>
        }
      />

      {/* Summary Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card glass">
          <span className="kpi-label">Total Products</span>
          <strong className="kpi-value">{summary.totalProducts}</strong>
        </div>
        <div className="admin-kpi-card glass kpi-highlight">
          <span className="kpi-label">Total Available Stock</span>
          <strong className="kpi-value">{summary.totalAvailable}</strong>
        </div>
        <div className={`admin-kpi-card glass ${summary.lowStock > 0 ? 'kpi-warn' : ''}`}>
          <span className="kpi-label">Low-Stock</span>
          <strong className="kpi-value">{summary.lowStock}</strong>
        </div>
        <div className={`admin-kpi-card glass ${summary.outOfStock > 0 ? 'kpi-alert' : ''}`}>
          <span className="kpi-label">Out-of-Stock</span>
          <strong className="kpi-value">{summary.outOfStock}</strong>
        </div>
      </div>

      {/* Product Stock Table */}
      <section className="portal-card glass" style={{ marginTop: '1.25rem' }}>
        <div className="portal-card-head">
          <h2>Warehouse Stock Levels</h2>
        </div>

        {loading ? (
          <div className="skeleton-row" />
        ) : inventory.length === 0 ? (
          <div className="empty-state-box">
            <p>No products in inventory yet. Add products in Products & Pricing.</p>
          </div>
        ) : (
          <div className="bill-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Size</th>
                  <th>Available</th>
                  <th>Min Threshold</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((item) => {
                  const img = getProductImage(item.productId);
                  return (
                    <tr key={item.productId}>
                      <td>
                        <div className="stock-prod-cell">
                          {img ? (
                            <img src={img} alt={item.productName} className="stock-thumb" />
                          ) : (
                            <span className="stock-thumb-fallback">
                              <Droplets size={16} />
                            </span>
                          )}
                          <strong>{item.productName}</strong>
                        </div>
                      </td>
                      <td>{item.size || '—'}</td>
                      <td>
                        <strong>{item.quantity}</strong>
                      </td>
                      <td>{item.minStock}</td>
                      <td>
                        <span className={`stock-pill ${item.status}`}>
                          {item.status === 'ok' ? 'OK' : item.status === 'low' ? 'Low' : 'Out'}
                        </span>
                      </td>
                      <td>
                        <div className="stock-actions-inline">
                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Plus size={13} />}
                            onClick={() => openAdjust(item.productId, item.productName, 'add')}
                          >
                            Add
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<Minus size={13} />}
                            onClick={() => openAdjust(item.productId, item.productName, 'remove')}
                          >
                            Remove
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Sliders size={13} />}
                            onClick={() => openAdjust(item.productId, item.productName, 'adjust')}
                          >
                            Adjust
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stock Movement History */}
      <section className="portal-card glass" style={{ marginTop: '1.25rem' }}>
        <div className="portal-card-head-between">
          <h2>Stock Movement History</h2>
          <div className="mov-filters">
            <div className="filter-search-wrap">
              <Search size={14} />
              <input
                type="text"
                className="form-input"
                placeholder="Search reason, actor, order…"
                value={movSearch}
                onChange={(e) => setMovSearch(e.target.value)}
              />
            </div>
            <select
              className="form-input"
              value={movTypeFilter}
              onChange={(e) => setMovTypeFilter(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="PURCHASE_REFILL">Restock / Refill</option>
              <option value="ORDER_RESERVED">Order Reserved</option>
              <option value="ORDER_CANCELLED">Order Cancelled</option>
              <option value="ADJUSTMENT">Manual Adjustment</option>
              <option value="DAMAGE">Damage / Removal</option>
            </select>
          </div>
        </div>

        {filteredMovements.length === 0 ? (
          <div className="empty-state-box">
            <p>No stock movements recorded yet.</p>
          </div>
        ) : (
          <div className="bill-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Change</th>
                  <th>Reason</th>
                  <th>Order</th>
                  <th>Actor</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {filteredMovements.map((m) => {
                  const prodName = products.find((p) => p.id === m.productId)?.name || m.productId;
                  const delta = m.change ?? m.quantity ?? 0;
                  return (
                    <tr key={m.id}>
                      <td>{prodName}</td>
                      <td>
                        <strong style={{ color: delta >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                          {delta >= 0 ? `+${delta}` : delta}
                        </strong>
                      </td>
                      <td>{m.reason}</td>
                      <td>{m.orderId || '—'}</td>
                      <td>{m.actor || m.performedBy}</td>
                      <td>{new Date(m.createdAt || m.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Adjust Modal */}
      {adjustModal && (
        <div className="portal-modal-overlay" onClick={() => setAdjustModal(null)}>
          <div className="portal-modal-card glass" onClick={(e) => e.stopPropagation()}>
            <h2>
              {adjustModal.mode === 'add'
                ? 'Add Stock'
                : adjustModal.mode === 'remove'
                  ? 'Remove Stock'
                  : 'Adjust Stock'}{' '}
              — {adjustModal.productName}
            </h2>
            <form onSubmit={handleAdjustSubmit} className="portal-form-stack">
              <div className="form-group">
                <label>
                  {adjustModal.mode === 'adjust'
                    ? 'Change Amount (positive or negative)'
                    : 'Quantity'}
                </label>
                <input
                  type="number"
                  className="form-input"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Reason *</label>
                <input
                  type="text"
                  className="form-input"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Required audit reason"
                  required
                />
              </div>
              <div className="modal-actions">
                <Button variant="ghost" onClick={() => setAdjustModal(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={submitting}>
                  {submitting ? 'Saving…' : 'Confirm'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
