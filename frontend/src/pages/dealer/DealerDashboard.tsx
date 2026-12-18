import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Minus,
  MapPin,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Clock,
  ShieldAlert,
  Banknote,
  AlertCircle,
  Lock,
  Building2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiDealer, getSession, saveSession } from '../../services/api';
import { resolveMediaUrl, WATER_JAR_FALLBACK_SVG } from '../../utils/media';
import LocationMapPicker from '../../components/LocationMapPicker';
import { Button, Card, Input } from '../../components/ui';
import type { Order, NotificationType } from '../../types';

interface DealerDashboardProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

interface DealerProduct {
  id: string;
  name: string;
  size?: string;
  description?: string;
  imageUrl?: string;
  dealerPricePaise: number;
  dealerPrice: number;
  stockQty: number;
  isActive: boolean;
}

interface CartItem {
  productId: string;
  quantity: number;
}

const DEALER_CART_KEY = 'aquago_dealer_cart';

export default function DealerDashboard({ onNotify }: DealerDashboardProps) {
  const { dealer, logoutDealer, refreshSessions } = useAuth();
  const navigate = useNavigate();

  const statusUpper = String(dealer?.status || 'PENDING').toUpperCase();

  // Re-apply form state for rejected dealers
  const [reapplyBizName, setReapplyBizName] = useState(dealer?.businessName || '');
  const [reapplyContact, setReapplyContact] = useState(dealer?.contactName || dealer?.name || '');
  const [reapplyMobile, setReapplyMobile] = useState(dealer?.mobile || dealer?.phone || '');
  const [reapplyAddress, setReapplyAddress] = useState(dealer?.businessAddress || '');
  const [reapplyGstin, setReapplyGstin] = useState(dealer?.gstin || '');
  const [reapplying, setReapplying] = useState(false);

  useEffect(() => {
    apiDealer.getProfile().then((res) => {
      if (res?.dealer) {
        const cur = getSession('dealer');
        if (cur) {
          saveSession('dealer', { ...cur, user: res.dealer });
          refreshSessions();
        }
        setReapplyBizName(res.dealer.businessName || '');
        setReapplyContact(res.dealer.contactName || res.dealer.name || '');
        setReapplyMobile(res.dealer.mobile || res.dealer.phone || '');
        setReapplyAddress(res.dealer.businessAddress || '');
        setReapplyGstin(res.dealer.gstin || '');
      }
    }).catch(() => {});
  }, [refreshSessions]);

  const [products, setProducts] = useState<DealerProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [deliveryZones, setDeliveryZones] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(DEALER_CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [checkoutStep, setCheckoutStep] = useState<'shop' | 1 | 2 | 3 | 'success'>('shop');
  const [locAddress, setLocAddress] = useState(dealer?.businessAddress || '');
  const [locArea, setLocArea] = useState('Central');
  const [locPincode, setLocPincode] = useState('722150');
  const [locNotes, setLocNotes] = useState('');
  const [locLat, setLocLat] = useState<number | undefined>(undefined);
  const [locLng, setLocLng] = useState<number | undefined>(undefined);
  const [locAccuracy, setLocAccuracy] = useState<number | undefined>(undefined);
  const [locCapturedAt, setLocCapturedAt] = useState<string | undefined>(undefined);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(DEALER_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    if (statusUpper !== 'APPROVED') {
      setLoading(false);
      return;
    }
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const [prodRes, settingsRes] = await Promise.all([
          apiDealer.getProducts(),
          apiDealer.getSettings().catch(() => null),
        ]);
        if (!mounted) return;
        setProducts(prodRes.products || []);
        if (settingsRes?.settings?.deliveryZones) {
          setDeliveryZones(settingsRes.settings.deliveryZones);
        }
      } catch (err: any) {
        onNotify?.(err?.message || 'Failed to load wholesale catalog', 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [statusUpper]);

  const setProductQty = (productId: string, nextQty: number, maxStock: number) => {
    if (!Number.isFinite(nextQty)) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }
    if (nextQty > maxStock) {
      onNotify?.(`Only ${maxStock} units available in stock.`, 'error');
      nextQty = maxStock;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === productId);
      if (existing) {
        return prev.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c));
      }
      return [...prev, { productId, quantity: nextQty }];
    });
  };

  const getQty = (productId: string) => cart.find((c) => c.productId === productId)?.quantity || 0;

  const cartSummary = useMemo(() => {
    let totalItems = 0;
    let totalPaise = 0;
    const detailed = cart
      .map((item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) return null;
        totalItems += item.quantity;
        totalPaise += prod.dealerPricePaise * item.quantity;
        return { ...item, product: prod, lineTotalPaise: prod.dealerPricePaise * item.quantity };
      })
      .filter(Boolean) as Array<{ productId: string; quantity: number; product: DealerProduct; lineTotalPaise: number }>;
    return { totalItems, totalPaise, detailed };
  }, [cart, products]);

  // Pending / Rejected / Suspended status gates
  if (statusUpper === 'PENDING') {
    return (
      <div className="portal-status-gate">
        <Card className="status-gate-card" style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
          <Clock size={44} color="var(--warning)" style={{ margin: '0 auto 0.5rem' }} />
          <h2>Waiting for owner approval</h2>
          <p>
            Your wholesale dealer account for <strong>{dealer?.businessName}</strong> is currently under review.
            Wholesale pricing and bulk ordering unlock immediately once the owner approves your application.
          </p>
          <Button variant="secondary" onClick={() => logoutDealer().then(() => navigate('/login?role=dealer'))}>
            Sign Out
          </Button>
        </Card>
      </div>
    );
  }

  if (statusUpper === 'REJECTED') {
    const handleReapply = async (e: React.FormEvent) => {
      e.preventDefault();
      if (reapplying) return;
      setReapplying(true);
      try {
        const res = await apiDealer.reapply({
          businessName: reapplyBizName.trim(),
          contactName: reapplyContact.trim(),
          mobile: reapplyMobile.trim(),
          businessAddress: reapplyAddress.trim(),
          gstin: reapplyGstin.trim() || undefined,
        });
        const cur = getSession('dealer');
        if (cur && res.dealer) {
          saveSession('dealer', { ...cur, user: res.dealer });
          refreshSessions();
        }
        onNotify?.('Application updated and resubmitted for approval!', 'success');
      } catch (err: any) {
        onNotify?.(err?.message || 'Could not resubmit application.', 'error');
      } finally {
        setReapplying(false);
      }
    };

    return (
      <div className="portal-status-gate">
        <Card className="status-gate-card" style={{ maxWidth: 520, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
            <ShieldAlert size={44} color="var(--danger)" style={{ margin: '0 auto 0.5rem' }} />
            <h2 style={{ margin: 0 }}>Dealer Application Rejected</h2>
            <p style={{ color: 'var(--danger)', fontWeight: 600, marginTop: '0.35rem' }}>
              Reason: {dealer?.rejectionReason || 'Not approved by operations.'}
            </p>
          </div>

          <form onSubmit={handleReapply} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Input
              label="Business Name"
              value={reapplyBizName}
              onChange={(e) => setReapplyBizName(e.target.value)}
              required
            />
            <Input
              label="Contact Name"
              value={reapplyContact}
              onChange={(e) => setReapplyContact(e.target.value)}
              required
            />
            <Input
              label="Mobile Number"
              type="tel"
              value={reapplyMobile}
              onChange={(e) => setReapplyMobile(e.target.value)}
              required
            />
            <Input
              label="Business Address"
              value={reapplyAddress}
              onChange={(e) => setReapplyAddress(e.target.value)}
              required
            />
            <Input
              label="GSTIN (Optional)"
              value={reapplyGstin}
              onChange={(e) => setReapplyGstin(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
              <Button type="submit" variant="primary" loading={reapplying} fullWidth>
                {reapplying ? 'Resubmitting…' : 'Edit & Re-apply'}
              </Button>
              <Button variant="ghost" fullWidth onClick={() => logoutDealer().then(() => navigate('/login?role=dealer'))}>
                Sign Out
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  if (statusUpper === 'SUSPENDED') {
    return (
      <div className="portal-status-gate">
        <Card className="status-gate-card" style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
          <ShieldAlert size={44} color="var(--danger)" style={{ margin: '0 auto 0.5rem' }} />
          <h2>Account Suspended</h2>
          <p>Your wholesale dealer account has been suspended. Please contact AquaGo support.</p>
          <Button variant="secondary" onClick={() => logoutDealer().then(() => navigate('/login?role=dealer'))}>
            Sign Out
          </Button>
        </Card>
      </div>
    );
  }

  const handlePlaceOrder = async () => {
    if (placingOrder || cartSummary.detailed.length === 0) return;
    setPlacingOrder(true);
    try {
      const res = await apiDealer.createOrder({
        deliveryAddress: locAddress.trim() || dealer?.businessAddress || 'Dealer Address',
        deliveryArea: locArea.trim() || 'Central',
        pincode: locPincode.trim() || '722150',
        latitude: locLat,
        longitude: locLng,
        accuracyMeters: locAccuracy,
        locationCapturedAt: locCapturedAt,
        items: cartSummary.detailed.map((d) => ({ productId: d.productId, quantity: d.quantity })),
        paymentMethod: 'COD',
        notes: locNotes.trim() || undefined,
        idempotencyKey,
      });
      setPlacedOrder(res.order);
      setCart([]);
      setCheckoutStep('success');
      onNotify?.('Wholesale order placed successfully!', 'success');
    } catch (err: any) {
      onNotify?.(err?.message || 'Failed to place wholesale order', 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  if (checkoutStep === 'success' && placedOrder) {
    return (
      <div className="portal-success-screen">
        <div className="portal-card glass success-card-inner">
          <CheckCircle2 size={52} className="text-emerald-500" />
          <h2>Wholesale Order Placed!</h2>
          <p>
            Order <strong>{placedOrder.orderNumber}</strong> has been queued for dispatch.
          </p>
          <div className="success-meta">
            <span>Total (Dealer Price):</span>
            <strong>₹{((placedOrder.totalAmountPaise ?? 0) / 100).toFixed(0)}</strong>
          </div>
          <div className="success-actions">
            <Button variant="primary" onClick={() => setCheckoutStep('shop')}>
              Back to Dealer Order
            </Button>
            <Button variant="secondary" onClick={() => navigate('/dealer/bills')}>
              View My Bills
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (checkoutStep !== 'shop') {
    const isZoneValid =
      deliveryZones.length === 0 ||
      deliveryZones.some(
        (z) =>
          z.toLowerCase().trim() === locPincode.trim().toLowerCase() ||
          locArea.toLowerCase().includes(z.toLowerCase().trim())
      );

    return (
      <div className="checkout-flow-wrap">
        <div className="checkout-header">
          <Button
            variant="ghost"
            size="sm"
            className="btn-back-ghost"
            leftIcon={<ArrowLeft size={18} />}
            onClick={() => setCheckoutStep(checkoutStep === 1 ? 'shop' : ((Number(checkoutStep) - 1) as 1 | 2))}
          >
            Back
          </Button>
          <div className="checkout-stepper">
            <span className={typeof checkoutStep === 'number' && checkoutStep >= 1 ? 'active' : ''}>1. Location</span>
            <span className={typeof checkoutStep === 'number' && checkoutStep >= 2 ? 'active' : ''}>2. Payment</span>
            <span className={typeof checkoutStep === 'number' && checkoutStep >= 3 ? 'active' : ''}>3. Confirm</span>
          </div>
        </div>

        {checkoutStep === 1 && (
          <div className="portal-card glass checkout-card">
            <h3>
              <MapPin size={18} /> Delivery Location
            </h3>

            <LocationMapPicker
              latitude={locLat}
              longitude={locLng}
              accuracyMeters={locAccuracy}
              autoRequestOnMount
              onLocationChange={(coords) => {
                setLocLat(coords.latitude);
                setLocLng(coords.longitude);
                setLocAccuracy(coords.accuracyMeters);
                setLocCapturedAt(coords.capturedAt);
                if (coords.reverseAddress) {
                  if (!locAddress && coords.reverseAddress.displayName) {
                    setLocAddress(coords.reverseAddress.displayName);
                  }
                  if (coords.reverseAddress.area) setLocArea(coords.reverseAddress.area);
                  if (coords.reverseAddress.postcode) setLocPincode(coords.reverseAddress.postcode);
                }
              }}
            />

            <div className="checkout-form-grid">
              <div className="water-field">
                <label>Business Delivery Address</label>
                <input
                  type="text"
                  value={locAddress}
                  onChange={(e) => setLocAddress(e.target.value)}
                  placeholder="Shop / Warehouse address"
                  required
                />
              </div>
              <div className="water-field">
                <label>Area / Locality</label>
                <input
                  type="text"
                  value={locArea}
                  onChange={(e) => setLocArea(e.target.value)}
                  placeholder="Area"
                />
              </div>
              <div className="water-field">
                <label>Pincode</label>
                <input
                  type="text"
                  value={locPincode}
                  onChange={(e) => setLocPincode(e.target.value)}
                  placeholder="722150"
                />
              </div>
              <div className="water-field">
                <label>Delivery Notes (Optional)</label>
                <input
                  type="text"
                  value={locNotes}
                  onChange={(e) => setLocNotes(e.target.value)}
                  placeholder="Unloading gate, timing, etc."
                />
              </div>
            </div>

            {!isZoneValid && locPincode.trim() && (
              <div className="water-auth-error">
                <AlertCircle size={16} />
                <span>Pincode {locPincode} is outside our serviceable zones ({deliveryZones.join(', ')}).</span>
              </div>
            )}

            <Button
              variant="primary"
              fullWidth
              disabled={!locAddress.trim() || !locPincode.trim() || !isZoneValid}
              rightIcon={<ArrowRight size={18} />}
              onClick={() => setCheckoutStep(2)}
            >
              Continue to Payment
            </Button>
          </div>
        )}

        {checkoutStep === 2 && (
          <div className="portal-card glass checkout-card">
            <h3>Payment Method</h3>
            <div className="payment-options-list">
              <label className="payment-option-card selected">
                <input type="radio" name="dealer-pay" checked readOnly />
                <Banknote size={22} />
                <div>
                  <strong>Cash on Delivery (COD)</strong>
                  <span>Pay on wholesale delivery arrival</span>
                </div>
              </label>

              <div className="payment-option-card disabled">
                <Lock size={20} />
                <div>
                  <strong>Pay Online (UPI / NetBanking)</strong>
                  <span>Coming soon</span>
                </div>
              </div>
            </div>

            <Button variant="primary" fullWidth rightIcon={<ArrowRight size={18} />} onClick={() => setCheckoutStep(3)}>
              Review Wholesale Order
            </Button>
          </div>
        )}

        {checkoutStep === 3 && (
          <div className="portal-card glass checkout-card">
            <h3>Confirm Wholesale Order</h3>
            <div className="confirm-summary-list">
              {cartSummary.detailed.map((item) => (
                <div key={item.productId} className="confirm-line-item">
                  <span>
                    {item.product.name} × {item.quantity}
                  </span>
                  <strong>₹{(item.lineTotalPaise / 100).toFixed(0)}</strong>
                </div>
              ))}
              <div className="confirm-total-row">
                <span>Total (Dealer Price)</span>
                <strong>₹{(cartSummary.totalPaise / 100).toFixed(0)}</strong>
              </div>
            </div>

            <div className="confirm-addr-box">
              <MapPin size={16} />
              <span>
                {locAddress}, {locArea} - {locPincode}
              </span>
            </div>

            <Button
              variant="primary"
              fullWidth
              loading={placingOrder}
              onClick={handlePlaceOrder}
            >
              {placingOrder ? 'Placing Order…' : 'Confirm & Place Wholesale Order'}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`shop-page-wrap ${cartSummary.totalItems > 0 ? 'has-sticky-cart' : ''}`}>
      <div className="shop-page-header">
        <div>
          <h1>Dealer Wholesale Order</h1>
          <p>
            <Building2 size={15} style={{ display: 'inline', verticalAlign: 'text-bottom' }} />{' '}
            {dealer?.businessName} — Exclusive wholesale dealer pricing
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flipkart-product-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="fk-product-card skeleton-card">
              <div className="skeleton-img" />
              <div className="skeleton-line" />
              <div className="skeleton-line short" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="portal-empty-state glass">
          <ShoppingBag size={40} />
          <h3>No wholesale products available</h3>
          <p>Products with dealer pricing will appear here once configured by the owner.</p>
        </div>
      ) : (
        <div className="flipkart-product-grid">
          {products.map((p) => {
            const qty = getQty(p.id);
            const outOfStock = p.stockQty <= 0;
            const lowStock = p.stockQty > 0 && p.stockQty <= 15;
            const overStockWarning = qty >= p.stockQty && p.stockQty > 0;

            return (
              <article key={p.id} className="fk-product-card">
                <div className="fk-img-box">
                  <img
                    src={resolveMediaUrl(p.imageUrl)}
                    alt={p.name}
                    width={240}
                    height={240}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = WATER_JAR_FALLBACK_SVG;
                    }}
                  />
                </div>

                <div className="fk-card-body">
                  <div className="fk-chips-row">
                    {p.size && <span className="fk-size-chip">{p.size}</span>}
                    <span
                      className={`fk-stock-chip ${outOfStock ? 'out' : lowStock ? 'low' : 'in'}`}
                    >
                      {outOfStock
                        ? 'Out of stock'
                        : lowStock
                          ? `Only ${p.stockQty} left`
                          : `In stock (${p.stockQty})`}
                    </span>
                  </div>

                  <h3 className="fk-title">{p.name}</h3>
                  <div className="fk-dealer-price-wrap">
                    <span className="fk-dealer-label">Dealer price</span>
                    <strong className="fk-price">₹{(p.dealerPricePaise / 100).toFixed(0)}</strong>
                  </div>

                  {qty === 0 ? (
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      className="fk-add-btn"
                      disabled={outOfStock}
                      leftIcon={<Plus size={16} />}
                      onClick={() => setProductQty(p.id, 1, p.stockQty)}
                    >
                      {outOfStock ? 'Out of stock' : 'Add Item'}
                    </Button>
                  ) : (
                    <div className="dealer-qty-controls">
                      <div className="fk-stepper">
                        <Button
                          variant="icon"
                          size="sm"
                          aria-label="Decrease quantity"
                          onClick={() => setProductQty(p.id, qty - 1, p.stockQty)}
                        >
                          <Minus size={16} />
                        </Button>
                        <input
                          type="number"
                          min={0}
                          max={p.stockQty}
                          value={qty}
                          aria-label={`Quantity for ${p.name}`}
                          onChange={(e) => setProductQty(p.id, Math.max(0, Number(e.target.value)), p.stockQty)}
                          className="dealer-qty-input"
                        />
                        <Button
                          variant="icon"
                          size="sm"
                          aria-label="Increase quantity"
                          disabled={qty >= p.stockQty}
                          onClick={() => setProductQty(p.id, qty + 1, p.stockQty)}
                        >
                          <Plus size={16} />
                        </Button>
                      </div>
                      <div className="dealer-quick-adds">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setProductQty(p.id, qty + 10, p.stockQty)}
                          disabled={qty >= p.stockQty}
                        >
                          +10
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setProductQty(p.id, qty + 50, p.stockQty)}
                          disabled={qty >= p.stockQty}
                        >
                          +50
                        </Button>
                      </div>
                      {overStockWarning && (
                        <small className="dealer-stock-warn">Max stock reached ({p.stockQty})</small>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {cartSummary.totalItems > 0 && (
        <div className="sticky-cart-bar-wrap">
          <div className="sticky-cart-bar">
            <div className="sticky-cart-info">
              <strong>
                {cartSummary.totalItems} {cartSummary.totalItems === 1 ? 'item' : 'items'}
              </strong>
              <span>·</span>
              <strong>₹{(cartSummary.totalPaise / 100).toFixed(0)}</strong>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="sticky-checkout-btn"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => {
                setIdempotencyKey(`dealer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
                setCheckoutStep(1);
              }}
            >
              Checkout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
