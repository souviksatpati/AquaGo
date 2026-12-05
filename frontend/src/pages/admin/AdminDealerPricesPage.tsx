import { useState, useEffect, useCallback } from 'react';
import { Save, History, AlertCircle } from 'lucide-react';
import { apiAdmin } from '../../services/api';
import { resolveMediaUrl, WATER_JAR_FALLBACK_SVG } from '../../utils/media';
import type { NotificationType } from '../../types';

interface AdminDealerPricesPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function AdminDealerPricesPage({ onNotify }: AdminDealerPricesPageProps) {
  const [products, setProducts] = useState<any[]>([]);
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [historyProduct, setHistoryProduct] = useState<any | null>(null);
  const [historyRows, setHistoryRows] = useState<any[]>([]);

  const loadPrices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiAdmin.getDealerPrices();
      const list = res.products || [];
      setProducts(list);
      const nextDraft: Record<string, string> = {};
      for (const p of list) {
        nextDraft[p.id] = p.dealerPricePaise != null ? String(p.dealerPricePaise / 100) : '';
      }
      setDraftPrices(nextDraft);
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to load dealer prices', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadPrices();
  }, [loadPrices]);

  const parsePaise = (val: string): number | null => {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) return NaN;
    return Math.round(num * 100);
  };

  const handleSaveRow = async (productId: string) => {
    const paise = parsePaise(draftPrices[productId] || '');
    if (Number.isNaN(paise)) {
      onNotify?.('Please enter a valid non-negative price in ₹.', 'error');
      return;
    }
    setSavingId(productId);
    try {
      await apiAdmin.updateProductDealerPrice(productId, paise);
      onNotify?.('Dealer price saved!', 'success');
      await loadPrices();
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to save dealer price', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAll = async () => {
    const items: Array<{ productId: string; dealerPricePaise: number | null }> = [];
    for (const p of products) {
      const paise = parsePaise(draftPrices[p.id] || '');
      if (Number.isNaN(paise)) {
        onNotify?.(`Invalid price for ${p.name}`, 'error');
        return;
      }
      items.push({ productId: p.id, dealerPricePaise: paise });
    }
    setSavingAll(true);
    try {
      await apiAdmin.bulkUpdateDealerPrices(items);
      onNotify?.('All dealer prices saved!', 'success');
      await loadPrices();
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to save all dealer prices', 'error');
    } finally {
      setSavingAll(false);
    }
  };

  const openHistory = async (product: any) => {
    setHistoryProduct(product);
    try {
      const res = await apiAdmin.getProductPriceHistory(product.id);
      setHistoryRows(res.history || []);
    } catch {
      setHistoryRows([]);
    }
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header-between">
        <div>
          <h1>Price for Dealer</h1>
          <p className="portal-page-subtitle">
            Set wholesale rates for approved dealers. Products without a dealer price are hidden from dealers. Changes apply to new orders only.
          </p>
        </div>
        <button type="button" className="btn-primary-action" style={{ width: 'auto' }} onClick={handleSaveAll} disabled={savingAll || loading}>
          <Save size={16} />
          <span>{savingAll ? 'Saving…' : 'Save all'}</span>
        </button>
      </div>

      {loading ? (
        <div className="skeleton-row" />
      ) : products.length === 0 ? (
        <div className="portal-empty-state glass">
          <AlertCircle size={36} />
          <h3>No products found</h3>
          <p>Add products in Products & Pricing first.</p>
        </div>
      ) : (
        <div className="dealer-prices-list">
          {products.map((p) => {
            const isUnset = p.dealerPricePaise == null;
            return (
              <article key={p.id} className="portal-card glass dealer-price-row-card">
                <div className="dp-prod-info">
                  <img
                    src={resolveMediaUrl(p.imageUrl)}
                    alt={p.name}
                    width={56}
                    height={56}
                    className="dp-thumb"
                    onError={(e) => {
                      e.currentTarget.src = WATER_JAR_FALLBACK_SVG;
                    }}
                  />
                  <div>
                    <strong>{p.name}</strong>
                    <div className="dp-meta-chips">
                      {p.size && <span className="fk-size-chip">{p.size}</span>}
                      <span className="dp-retail-chip">Retail: ₹{(p.retailPricePaise / 100).toFixed(0)}</span>
                      {isUnset && <span className="fk-stock-chip low">Not set</span>}
                    </div>
                  </div>
                </div>

                <div className="dp-edit-controls">
                  <label className="dp-input-label">
                    <span>Dealer Price (₹)</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Not set"
                      value={draftPrices[p.id] ?? ''}
                      onChange={(e) => setDraftPrices((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    />
                  </label>

                  <div className="dp-btn-group">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={savingId === p.id}
                      onClick={() => handleSaveRow(p.id)}
                    >
                      <Save size={14} /> {savingId === p.id ? 'Saving…' : 'Save'}
                    </button>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => openHistory(p)}>
                      <History size={14} /> History
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {historyProduct && (
        <div className="modal-backdrop" onClick={() => setHistoryProduct(null)}>
          <div className="modal-card glass" onClick={(e) => e.stopPropagation()}>
            <h3>Price History — {historyProduct.name}</h3>
            {historyRows.length === 0 ? (
              <p>No price changes recorded yet.</p>
            ) : (
              <div className="history-list">
                {historyRows.map((h) => (
                  <div key={h.id} className="history-item-row">
                    <div>
                      <strong>{h.priceType}</strong>
                      <span>
                        {h.oldPricePaise != null ? `₹${(h.oldPricePaise / 100).toFixed(0)}` : 'Unset'} → ₹
                        {(h.newPricePaise / 100).toFixed(0)}
                      </span>
                    </div>
                    <small>
                      {h.changedBy} • {new Date(h.createdAt).toLocaleString('en-IN')}
                    </small>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="btn-outline" style={{ marginTop: '1rem' }} onClick={() => setHistoryProduct(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
