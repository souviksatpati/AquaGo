// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Admin Products & Pricing (CRUD + Photo Upload + Soft Delete)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Power, Droplets, Upload, X } from 'lucide-react';
import { apiAdmin } from '../../services/api';
import type { Product, NotificationType } from '../../types';

interface AdminProductsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function AdminProductsPage({ onNotify }: AdminProductsPageProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [size, setSize] = useState('20L');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('60');
  const [openingStock, setOpeningStock] = useState('50');
  const [minStock, setMinStock] = useState('10');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiAdmin.getProducts();
      setProducts(res.products || []);
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to load products.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openAddModal = () => {
    setEditingProd(null);
    setName('');
    setSize('20L');
    setDescription('');
    setPrice('60');
    setOpeningStock('50');
    setMinStock('10');
    setPhotoFile(null);
    setPhotoPreview('');
    setModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setEditingProd(prod);
    setName(prod.name || '');
    setSize(String(prod.size || '20L'));
    setDescription(prod.description || '');
    setPrice(String(prod.pricePaise ? prod.pricePaise / 100 : prod.price || 0));
    setOpeningStock(String(prod.stockQty ?? 0));
    setMinStock(String(prod.minStock ?? 10));
    setPhotoFile(null);
    setPhotoPreview(prod.imageUrl || '');
    setModalOpen(true);
  };

  const handleFileChange = (file: File | null) => {
    setPhotoFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setPhotoPreview(url);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || Number(price) <= 0) {
      onNotify?.('Product name and positive price are required.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', name.trim());
      fd.append('size', size.trim());
      fd.append('description', description.trim());
      fd.append('price', String(Number(price)));
      fd.append('minStock', String(Math.max(0, Number(minStock))));
      if (!editingProd) {
        fd.append('initialStock', String(Math.max(0, Number(openingStock))));
      }
      if (photoFile) {
        fd.append('photo', photoFile);
      }

      if (editingProd?.id) {
        await apiAdmin.updateProduct(editingProd.id, fd);
        onNotify?.('Product updated. New price is live for customers.', 'success');
      } else {
        await apiAdmin.createProduct(fd);
        onNotify?.('Product added to catalog.', 'success');
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (prod: Product) => {
    if (!prod.id) return;
    try {
      await apiAdmin.updateProduct(prod.id, { isActive: !prod.isActive });
      onNotify?.(
        prod.isActive ? 'Product deactivated.' : 'Product activated.',
        'info'
      );
      await loadProducts();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async (prod: Product) => {
    if (!prod.id) return;
    try {
      await apiAdmin.deleteProduct(prod.id);
      onNotify?.('Product removed (or deactivated if used in past orders).', 'info');
      await loadProducts();
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to delete product.', 'error');
    }
  };

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header-between">
        <div>
          <h1>Products & Pricing</h1>
          <p className="portal-page-subtitle">
            Manage catalog items, photos, and live pricing. Past orders always keep their snapshot prices.
          </p>
        </div>
        <button type="button" className="btn-primary btn-sm" onClick={openAddModal}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      {loading ? (
        <div className="shop-products-grid">
          {[1, 2].map((n) => (
            <div key={n} className="skeleton-row" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="portal-card glass empty-state-box">
          <Droplets size={36} className="text-sky-500" />
          <h3>No products yet</h3>
          <p>Add your first water jar or bottle to make it available for customers.</p>
          <button type="button" className="btn-primary" onClick={openAddModal}>
            <Plus size={16} /> Add First Product
          </button>
        </div>
      ) : (
        <div className="shop-products-grid">
          {products.map((prod) => {
            const unitPrice = prod.pricePaise ? prod.pricePaise / 100 : prod.price || 0;
            return (
              <div key={prod.id} className="shop-product-card glass">
                <div className="shop-prod-visual">
                  {prod.imageUrl ? (
                    <img src={prod.imageUrl} alt={prod.name} className="shop-prod-img" />
                  ) : (
                    <div className="shop-prod-placeholder">
                      <Droplets size={36} className="text-sky-500" />
                    </div>
                  )}
                  {prod.size && <span className="prod-size-badge">{prod.size}</span>}
                  <span
                    className={`stock-pill ${prod.isActive ? 'ok' : 'out'}`}
                    style={{ position: 'absolute', top: '10px', right: '10px' }}
                  >
                    {prod.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="shop-prod-body">
                  <h3>{prod.name}</h3>
                  {prod.description && <p className="shop-prod-desc">{prod.description}</p>}

                  <div className="shop-prod-meta">
                    <span className="shop-prod-price">₹{unitPrice}</span>
                    <span className="bill-qty-meta">
                      Stock: <strong>{prod.stockQty ?? 0}</strong> (Min {prod.minStock ?? 10})
                    </span>
                  </div>

                  <div className="addr-card-actions" style={{ marginTop: '0.75rem' }}>
                    <button
                      type="button"
                      className="btn-ghost btn-xs"
                      onClick={() => openEditModal(prod)}
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-xs"
                      onClick={() => handleToggleActive(prod)}
                    >
                      <Power size={13} /> {prod.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-xs text-danger"
                      onClick={() => handleDelete(prod)}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="portal-modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="portal-modal-card glass" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{editingProd ? 'Edit Product' : 'Add New Product'}</h2>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="portal-form-stack">
              <div className="addr-form-grid">
                <div className="form-group">
                  <label>Product Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. 20L Mineral Jar"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Size</label>
                  <input
                    type="text"
                    className="form-input"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="e.g. 20L"
                  />
                </div>
                <div className="form-group">
                  <label>Price (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="form-input"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </div>
                {!editingProd && (
                  <div className="form-group">
                    <label>Opening Stock</label>
                    <input
                      type="number"
                      min="0"
                      className="form-input"
                      value={openingStock}
                      onChange={(e) => setOpeningStock(e.target.value)}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label>Min Stock Threshold</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  className="form-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="10-stage RO+UV purified drinking water"
                />
              </div>

              <div className="form-group">
                <label>Product Photo</label>
                <div className="photo-upload-row">
                  <label className="btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} /> Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                    />
                  </label>
                  {photoPreview && (
                    <img src={photoPreview} alt="Preview" className="upload-preview-thumb" />
                  )}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingProd ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
