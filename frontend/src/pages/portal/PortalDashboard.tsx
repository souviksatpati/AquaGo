// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Customer Order (Flipkart-Style Shopping & 3-Step Checkout)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Minus,
  MapPin,
  CreditCard,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Navigation,
  Droplets,
  AlertCircle,
  Banknote,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiCustomer } from '../../services/api';
import { resolveMediaUrl, WATER_JAR_FALLBACK_SVG } from '../../utils/media';
import LocationMapPicker from '../../components/LocationMapPicker';
import { Button } from '../../components/ui';
import type { Product, SavedAddress, Order, NotificationType } from '../../types';

interface PortalDashboardProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

interface CartItem {
  productId: string;
  quantity: number;
}

const CART_STORAGE_KEY = 'aquago_customer_cart';

export default function PortalDashboard({ onNotify }: PortalDashboardProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Catalog, Zones & Payment Availability
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [deliveryZones, setDeliveryZones] = useState<string[]>([]);
  const [onlinePaymentActive, setOnlinePaymentActive] = useState(false);
  const [onlinePaymentBadge, setOnlinePaymentBadge] = useState('Coming soon');

  // Persistent Cart (survives page refresh)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Checkout Flow State: 'shop' | 1 (Location) | 2 (Payment) | 3 (Confirm) | 'success'
  const [checkoutStep, setCheckoutStep] = useState<'shop' | 1 | 2 | 3 | 'success'>('shop');

  // Saved Addresses & Location Form
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);

  const [locName, setLocName] = useState(user?.name || '');
  const [locMobile, setLocMobile] = useState(user?.phone || '');
  const [locAddress, setLocAddress] = useState('');
  const [locArea, setLocArea] = useState('');
  const [locPincode, setLocPincode] = useState('');
  const [locNotes, setLocNotes] = useState('');
  const [locLat, setLocLat] = useState<number | undefined>(undefined);
  const [locLng, setLocLng] = useState<number | undefined>(undefined);
  const [locAccuracy, setLocAccuracy] = useState<number | undefined>(undefined);
  const [locCapturedAt, setLocCapturedAt] = useState<string | undefined>(undefined);
  const [saveAddressChecked, setSaveAddressChecked] = useState(true);
  const [locatingGps, setLocatingGps] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);

  // Payment & Submission State
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  // Persist cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  // Fetch live products, delivery zones, payment methods, and saved addresses
  useEffect(() => {
    let mounted = true;
    async function loadInitialData() {
      setLoadingProducts(true);
      try {
        const [menuRes, settingsRes, payRes, addrRes] = await Promise.all([
          apiCustomer.getMenu().catch(() => ({ products: [] })),
          apiCustomer.getSettings().catch(() => null),
          apiCustomer.getPaymentMethods().catch(() => null),
          apiCustomer.getAddresses().catch(() => ({ addresses: [] })),
        ]);

        if (!mounted) return;

        setProducts(menuRes.products || []);
        if (settingsRes?.settings?.deliveryZones) {
          setDeliveryZones(settingsRes.settings.deliveryZones);
        }
        if (payRes?.paymentMethods?.online) {
          setOnlinePaymentActive(Boolean(payRes.paymentMethods.online.active));
          setOnlinePaymentBadge(payRes.paymentMethods.online.badge || 'Coming soon');
        }

        const addrs = addrRes.addresses || [];
        setSavedAddresses(addrs);
        if (addrs.length > 0) {
          const def = addrs.find((a) => a.isDefault) || addrs[0];
          setSelectedAddressId(def.id);
          setShowNewAddressForm(false);
        } else {
          setShowNewAddressForm(true);
        }
      } finally {
        if (mounted) setLoadingProducts(false);
      }
    }
    loadInitialData();
    return () => {
      mounted = false;
    };
  }, []);

  // Reconcile cart quantities with live product availability
  const cartDetails = useMemo(() => {
    const items = cart
      .map((ci) => {
        const prod = products.find((p) => p.id === ci.productId);
        if (!prod) return null;
        const unitPrice = prod.pricePaise ? prod.pricePaise / 100 : prod.price || 0;
        const stock = prod.stockQty ?? 0;
        const validQty = Math.min(ci.quantity, Math.max(0, stock));
        if (validQty <= 0) return null;
        return {
          product: prod,
          quantity: validQty,
          unitPrice,
          lineTotal: unitPrice * validQty,
        };
      })
      .filter(Boolean) as Array<{
        product: Product;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }>;

    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    const totalAmount = items.reduce((sum, i) => sum + i.lineTotal, 0);
    return { items, totalItems, totalAmount };
  }, [cart, products]);

  const getProductQty = (productId: string) =>
    cart.find((c) => c.productId === productId)?.quantity || 0;

  const updateCartQty = (product: Product, delta: number) => {
    const pid = product.id || '';
    const maxStock = product.stockQty ?? 0;
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === pid);
      const currentQty = existing ? existing.quantity : 0;
      const nextQty = Math.max(0, Math.min(maxStock, currentQty + delta));

      if (delta > 0 && currentQty >= maxStock) {
        onNotify?.(`Only ${maxStock} units available in stock.`, 'warning');
        return prev;
      }

      if (nextQty === 0) {
        return prev.filter((c) => c.productId !== pid);
      }
      if (existing) {
        return prev.map((c) => (c.productId === pid ? { ...c, quantity: nextQty } : c));
      }
      return [...prev, { productId: pid, quantity: nextQty }];
    });
  };

  // Validate delivery zone against SiteSettings.deliveryZones
  const getZoneValidationError = (pincodeVal: string, areaVal: string): string | null => {
    if (!deliveryZones || deliveryZones.length === 0) return null;
    const pin = pincodeVal.trim().toLowerCase();
    const area = areaVal.trim().toLowerCase();

    const matched = deliveryZones.some((z) => {
      const zLow = String(z).toLowerCase().trim();
      return (
        pin === zLow ||
        (area && (area.includes(zLow) || zLow.includes(area)))
      );
    });

    if (!matched) {
      return `Sorry! We don't deliver to pincode "${pincodeVal}" yet. Serviceable pincodes/areas: ${deliveryZones.join(', ')}.`;
    }
    return null;
  };

  const activeSavedAddress = useMemo(
    () => savedAddresses.find((a) => a.id === selectedAddressId) || null,
    [savedAddresses, selectedAddressId]
  );

  // Selected delivery details for Step 2 & Step 3
  const effectiveDelivery = useMemo(() => {
    if (!showNewAddressForm && activeSavedAddress) {
      return {
        name: locName || user?.name || 'Customer',
        mobile: activeSavedAddress.phone || locMobile || user?.phone || '',
        address: [activeSavedAddress.houseFlat, activeSavedAddress.street, activeSavedAddress.city]
          .filter(Boolean)
          .join(', '),
        area: activeSavedAddress.area || activeSavedAddress.city || 'Central',
        pincode: activeSavedAddress.pincode,
        notes: locNotes.trim(),
        lat: activeSavedAddress.lat,
        lng: activeSavedAddress.lng,
      };
    }
    return {
      name: locName.trim(),
      mobile: locMobile.trim(),
      address: locAddress.trim(),
      area: locArea.trim() || 'Central',
      pincode: locPincode.trim(),
      notes: locNotes.trim(),
      lat: locLat,
      lng: locLng,
    };
  }, [
    showNewAddressForm,
    activeSavedAddress,
    locName,
    locMobile,
    locAddress,
    locArea,
    locPincode,
    locNotes,
    locLat,
    locLng,
    user,
  ]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      onNotify?.('Geolocation is not supported by your browser.', 'error');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLat(pos.coords.latitude);
        setLocLng(pos.coords.longitude);
        setLocatingGps(false);
        onNotify?.('GPS location captured for accurate doorstep delivery!', 'success');
      },
      () => {
        setLocatingGps(false);
        onNotify?.('Could not get your location. Please allow browser location permission.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleStartCheckout = () => {
    if (cartDetails.totalItems === 0) {
      onNotify?.('Add at least one item to your cart first.', 'warning');
      return;
    }
    setIdempotencyKey(`ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setCheckoutStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProceedToPayment = () => {
    if (!effectiveDelivery.name || effectiveDelivery.mobile.length < 10) {
      onNotify?.('Please provide your full name and 10-digit mobile number.', 'error');
      return;
    }
    if (!effectiveDelivery.address || effectiveDelivery.address.length < 3) {
      onNotify?.('Please enter your complete delivery address.', 'error');
      return;
    }
    if (!effectiveDelivery.pincode || effectiveDelivery.pincode.length < 4) {
      onNotify?.('Please enter a valid delivery pincode.', 'error');
      return;
    }
    const zoneErr = getZoneValidationError(effectiveDelivery.pincode, effectiveDelivery.area);
    if (zoneErr) {
      onNotify?.(zoneErr, 'error');
      return;
    }
    setCheckoutStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProceedToConfirm = () => {
    if (paymentMethod === 'ONLINE' && !onlinePaymentActive) {
      onNotify?.('Online payment is coming soon. Please choose Cash on Delivery.', 'warning');
      return;
    }
    setCheckoutStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlaceOrder = async () => {
    if (placingOrder) return;
    setPlacingOrder(true);
    try {
      // Save address if user entered a new one and checked "Save this address"
      if (showNewAddressForm && saveAddressChecked) {
        try {
          const savedRes = await apiCustomer.createAddress({
            label: 'Home',
            houseFlat: locAddress.trim(),
            area: locArea.trim(),
            city: 'Bankura',
            pincode: locPincode.trim(),
            phone: locMobile.trim(),
            lat: locLat,
            lng: locLng,
            isDefault: savedAddresses.length === 0,
          });
          setSavedAddresses((prev) => [savedRes.address, ...prev]);
          setSelectedAddressId(savedRes.address.id);
        } catch {
          // Do not block order placement if address saving fails
        }
      }

      const res = await apiCustomer.createOrder({
        deliveryAddress: effectiveDelivery.address,
        deliveryArea: effectiveDelivery.area,
        pincode: effectiveDelivery.pincode,
        deliveryLat: effectiveDelivery.lat,
        deliveryLng: effectiveDelivery.lng,
        latitude: effectiveDelivery.lat,
        longitude: effectiveDelivery.lng,
        accuracyMeters: locAccuracy,
        locationCapturedAt: locCapturedAt,
        items: cartDetails.items.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
        paymentMethod,
        notes: effectiveDelivery.notes || undefined,
        idempotencyKey,
      });

      setPlacedOrder(res.order);
      setCart([]);
      localStorage.removeItem(CART_STORAGE_KEY);
      setCheckoutStep('success');
      onNotify?.('Order placed successfully!', 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      onNotify?.(err.message || 'Could not place order. Please try again.', 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  // ─── SUCCESS SCREEN ───
  if (checkoutStep === 'success' && placedOrder) {
    const isAssigned = placedOrder.status === 'ASSIGNED' || Boolean(placedOrder.partnerName);
    return (
      <div className="portal-page-wrap">
        <div className="order-success-card glass">
          <div className="success-icon-ring">
            <CheckCircle2 size={46} className="text-emerald-500" />
          </div>
          <h1>Order Confirmed!</h1>
          <p className="success-order-num">
            Order Number: <strong>{placedOrder.orderNumber || placedOrder.id}</strong>
          </p>

          <div className="success-status-pill">
            {isAssigned
              ? `Assigned to ${placedOrder.partnerName}`
              : 'Pending Assignment — Finding a nearby delivery partner'}
          </div>

          <p className="success-subtext">
            You can view live status updates, your printable invoice, and delivery partner details anytime in My Bills.
          </p>

          <div className="success-actions">
            <Button
              variant="primary"
              rightIcon={<ArrowRight size={16} />}
              onClick={() => navigate('/portal/bills')}
            >
              View in My Bills
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setPlacedOrder(null);
                setCheckoutStep('shop');
              }}
            >
              Order More Water
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ─── 3-STEP CHECKOUT FLOW ───
  if (checkoutStep !== 'shop') {
    const zoneWarning = showNewAddressForm
      ? locPincode.trim().length >= 4
        ? getZoneValidationError(locPincode, locArea)
        : null
      : activeSavedAddress
        ? getZoneValidationError(activeSavedAddress.pincode, activeSavedAddress.area || '')
        : null;

    return (
      <div className="portal-page-wrap">
        <div className="checkout-top-bar">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft size={16} />}
            onClick={() => {
              if (checkoutStep === 1) setCheckoutStep('shop');
              else if (checkoutStep === 2) setCheckoutStep(1);
              else if (checkoutStep === 3) setCheckoutStep(2);
            }}
          >
            Back
          </Button>
          <h1>Checkout</h1>
        </div>

        {/* 3-Step Progress Indicator */}
        <div className="checkout-stepper" aria-label="Checkout progress">
          <div className={`stepper-step ${typeof checkoutStep === 'number' && checkoutStep >= 1 ? 'active' : ''} ${typeof checkoutStep === 'number' && checkoutStep > 1 ? 'done' : ''}`}>
            <span className="step-num">{typeof checkoutStep === 'number' && checkoutStep > 1 ? '✓' : '1'}</span>
            <span className="step-label">Location</span>
          </div>
          <div className="stepper-line" />
          <div className={`stepper-step ${typeof checkoutStep === 'number' && checkoutStep >= 2 ? 'active' : ''} ${typeof checkoutStep === 'number' && checkoutStep > 2 ? 'done' : ''}`}>
            <span className="step-num">{typeof checkoutStep === 'number' && checkoutStep > 2 ? '✓' : '2'}</span>
            <span className="step-label">Payment</span>
          </div>
          <div className="stepper-line" />
          <div className={`stepper-step ${typeof checkoutStep === 'number' && checkoutStep >= 3 ? 'active' : ''}`}>
            <span className="step-num">3</span>
            <span className="step-label">Confirm</span>
          </div>
        </div>

        {/* STEP 1: LOCATION */}
        {checkoutStep === 1 && (
          <div className="portal-card glass checkout-step-card">
            <div className="portal-card-head">
              <MapPin size={18} className="text-sky-500" />
              <h2>1. Delivery Location</h2>
            </div>

            {savedAddresses.length > 0 && !showNewAddressForm && activeSavedAddress ? (
              <div className="selected-saved-address-box">
                <div className="saved-addr-header">
                  <span className="addr-label-pill">{activeSavedAddress.label || 'Saved Address'}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowNewAddressForm(true)}
                  >
                    Change / Add New
                  </Button>
                </div>

                {savedAddresses.length > 1 && (
                  <div className="saved-addr-switcher">
                    {savedAddresses.map((addr) => (
                      <Button
                        key={addr.id}
                        variant={addr.id === selectedAddressId ? 'primary' : 'secondary'}
                        size="sm"
                        className={`addr-chip-btn ${addr.id === selectedAddressId ? 'selected' : ''}`}
                        onClick={() => setSelectedAddressId(addr.id)}
                      >
                        <strong>{addr.label}</strong>
                        <span>
                          {addr.houseFlat}, {addr.pincode}
                        </span>
                      </Button>
                    ))}
                  </div>
                )}

                <p className="selected-addr-text">
                  <strong>{effectiveDelivery.name}</strong> • {effectiveDelivery.mobile}
                  <br />
                  {effectiveDelivery.address} ({effectiveDelivery.area}) — Pincode:{' '}
                  <strong>{effectiveDelivery.pincode}</strong>
                </p>

                <div className="form-group" style={{ marginTop: '0.85rem' }}>
                  <label htmlFor="saved-notes">Delivery Instructions (optional)</label>
                  <input
                    id="saved-notes"
                    type="text"
                    className="form-input"
                    value={locNotes}
                    onChange={(e) => setLocNotes(e.target.value)}
                    placeholder="e.g. Ring bell twice, leave near gate"
                  />
                </div>
              </div>
            ) : (
              <div className="portal-form-stack">
                {savedAddresses.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowNewAddressForm(false)}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    ← Use Saved Address
                  </Button>
                )}

                <div className="addr-form-grid">
                  <div className="form-group">
                    <label htmlFor="chk-name">Full Name *</label>
                    <input
                      id="chk-name"
                      type="text"
                      className="form-input"
                      value={locName}
                      onChange={(e) => setLocName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="chk-mobile">Mobile Number *</label>
                    <input
                      id="chk-mobile"
                      type="tel"
                      className="form-input"
                      value={locMobile}
                      onChange={(e) => setLocMobile(e.target.value)}
                      placeholder="10-digit mobile"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="chk-addr">House / Flat / Street Address *</label>
                  <input
                    id="chk-addr"
                    type="text"
                    className="form-input"
                    value={locAddress}
                    onChange={(e) => setLocAddress(e.target.value)}
                    placeholder="House No, Building, Street / Landmark"
                    required
                  />
                </div>

                <div className="addr-form-grid">
                  <div className="form-group">
                    <label htmlFor="chk-area">Area / Locality *</label>
                    <input
                      id="chk-area"
                      type="text"
                      className="form-input"
                      value={locArea}
                      onChange={(e) => setLocArea(e.target.value)}
                      placeholder="e.g. Sarenga, Bankura"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="chk-pin">Pincode *</label>
                    <input
                      id="chk-pin"
                      type="text"
                      className="form-input"
                      value={locPincode}
                      onChange={(e) => setLocPincode(e.target.value)}
                      placeholder={deliveryZones[0] || '722150'}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="chk-notes">Delivery Instructions (optional)</label>
                  <input
                    id="chk-notes"
                    type="text"
                    className="form-input"
                    value={locNotes}
                    onChange={(e) => setLocNotes(e.target.value)}
                    placeholder="Gate code, call on arrival, etc."
                  />
                </div>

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
                      if (!locArea && coords.reverseAddress.area) {
                        setLocArea(coords.reverseAddress.area);
                      }
                      if (!locPincode && coords.reverseAddress.postcode) {
                        setLocPincode(coords.reverseAddress.postcode);
                      }
                    }
                  }}
                />

                <div className="checkout-gps-row">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={locatingGps}
                    leftIcon={<Navigation size={15} />}
                    onClick={handleUseCurrentLocation}
                  >
                    {locatingGps
                      ? 'Detecting Location…'
                      : locLat
                        ? 'Current Location Saved ✓'
                        : 'Use my current location'}
                  </Button>

                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={saveAddressChecked}
                      onChange={(e) => setSaveAddressChecked(e.target.checked)}
                    />
                    <span>Save this address</span>
                  </label>
                </div>
              </div>
            )}

            {zoneWarning && (
              <div className="zone-error-banner" role="alert">
                <AlertCircle size={17} />
                <span>{zoneWarning}</span>
              </div>
            )}

            <div className="checkout-step-footer">
              <Button
                variant="primary"
                rightIcon={<ArrowRight size={16} />}
                onClick={handleProceedToPayment}
                disabled={Boolean(zoneWarning)}
              >
                Continue to Payment
              </Button>
            </div>
          </div>
        )}

        {/* STEP 2: PAYMENT */}
        {checkoutStep === 2 && (
          <div className="portal-card glass checkout-step-card">
            <div className="portal-card-head">
              <CreditCard size={18} className="text-sky-500" />
              <h2>2. Payment Method</h2>
            </div>

            <div className="payment-options-stack">
              <Button
                variant={paymentMethod === 'COD' ? 'secondary' : 'ghost'}
                className={`payment-option-card ${paymentMethod === 'COD' ? 'selected' : ''}`}
                onClick={() => setPaymentMethod('COD')}
              >
                <div className="pay-opt-icon">
                  <Banknote size={22} className="text-emerald-500" />
                </div>
                <div className="pay-opt-info">
                  <div className="pay-opt-title-row">
                    <strong>Cash on Delivery</strong>
                    <span className="pay-badge-active">Available</span>
                  </div>
                  <p>Pay cash when your pure water jars arrive at your doorstep.</p>
                </div>
              </Button>

              <Button
                variant="ghost"
                className={`payment-option-card ${!onlinePaymentActive ? 'disabled' : ''} ${paymentMethod === 'ONLINE' ? 'selected' : ''
                  }`}
                onClick={() => {
                  if (onlinePaymentActive) setPaymentMethod('ONLINE');
                }}
                disabled={!onlinePaymentActive}
              >
                <div className="pay-opt-icon">
                  <Lock size={20} className="text-slate-400" />
                </div>
                <div className="pay-opt-info">
                  <div className="pay-opt-title-row">
                    <strong>Pay Online (Razorpay / UPI)</strong>
                    <span className="pay-badge-soon">{onlinePaymentBadge}</span>
                  </div>
                  <p>
                    {onlinePaymentActive
                      ? 'Pay securely via UPI, Cards, or NetBanking.'
                      : 'Online payment gateway is being configured. Please use Cash on Delivery.'}
                  </p>
                </div>
              </Button>
            </div>

            <div className="checkout-step-footer">
              <Button variant="primary" rightIcon={<ArrowRight size={16} />} onClick={handleProceedToConfirm}>
                Review & Confirm
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3: CONFIRM */}
        {checkoutStep === 3 && (
          <div className="portal-card glass checkout-step-card">
            <div className="portal-card-head">
              <Sparkles size={18} className="text-sky-500" />
              <h2>3. Review & Confirm Order</h2>
            </div>

            <div className="confirm-summary-block">
              <h3>Items ({cartDetails.totalItems})</h3>
              <div className="confirm-items-list">
                {cartDetails.items.map((item) => (
                  <div key={item.product.id} className="confirm-item-row">
                    <div>
                      <strong>{item.product.name}</strong>
                      <span className="confirm-item-meta">
                        {item.product.size ? `${item.product.size} • ` : ''}₹{item.unitPrice} × {item.quantity}
                      </span>
                    </div>
                    <strong>₹{item.lineTotal}</strong>
                  </div>
                ))}
              </div>
              <div className="confirm-total-row">
                <span>Total Payable</span>
                <strong>₹{cartDetails.totalAmount}</strong>
              </div>
            </div>

            <div className="confirm-details-grid">
              <div className="confirm-detail-box">
                <span className="detail-label">Deliver To</span>
                <p>
                  <strong>{effectiveDelivery.name}</strong> ({effectiveDelivery.mobile})
                  <br />
                  {effectiveDelivery.address}, {effectiveDelivery.area} — {effectiveDelivery.pincode}
                </p>
                {effectiveDelivery.notes && (
                  <p className="detail-note">Note: {effectiveDelivery.notes}</p>
                )}
              </div>

              <div className="confirm-detail-box">
                <span className="detail-label">Payment Method</span>
                <p>
                  <strong>{paymentMethod === 'COD' ? 'Cash on Delivery' : 'Pay Online'}</strong>
                  <br />
                  Pay ₹{cartDetails.totalAmount} upon delivery
                </p>
              </div>
            </div>

            <div className="checkout-step-footer">
              <Button
                variant="primary"
                className="btn-place-order"
                onClick={handlePlaceOrder}
                loading={placingOrder}
              >
                {placingOrder ? 'Placing Order…' : `Place Order • ₹${cartDetails.totalAmount}`}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── CUSTOMER ORDER SHOPPING CATALOG ───
  return (
    <div className={`portal-page-wrap portal-shop-wrap ${cartDetails.totalItems > 0 ? 'has-sticky-cart' : ''}`}>
      <div className="portal-page-header">
        <div>
          <h1>Order Pure Water</h1>
          <p className="portal-page-subtitle">
            Fresh 10-stage RO+UV jars delivered to your doorstep in 2 hours.
          </p>
        </div>
      </div>

      {loadingProducts ? (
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
        <div className="portal-card glass empty-state-box">
          <Droplets size={36} className="text-sky-500" />
          <h3>No products available right now</h3>
          <p>Please check back shortly or contact support.</p>
        </div>
      ) : (
        <div className="flipkart-product-grid">
          {products.map((prod) => {
            const pid = prod.id || '';
            const qtyInCart = getProductQty(pid);
            const stock = prod.stockQty ?? 0;
            const outOfStock = !prod.isActive || stock <= 0;
            const unitPrice = prod.pricePaise ? prod.pricePaise / 100 : prod.price || 0;

            return (
              <div
                key={prod.id}
                className={`fk-product-card ${outOfStock ? 'out-of-stock' : ''}`}
              >
                <div className="fk-img-box">
                  <img
                    src={resolveMediaUrl(prod.imageUrl)}
                    alt={prod.name || 'Water Jar'}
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
                    {prod.size && <span className="fk-size-chip">{prod.size}</span>}
                    {outOfStock ? (
                      <span className="fk-stock-chip out">Out of stock</span>
                    ) : stock <= (prod.minStock || 10) ? (
                      <span className="fk-stock-chip low">Only {stock} left</span>
                    ) : (
                      <span className="fk-stock-chip in">In stock</span>
                    )}
                  </div>

                  <h3 className="fk-title">{prod.name}</h3>
                  <strong className="fk-price">₹{unitPrice}</strong>

                  <div className="shop-prod-action">
                    {outOfStock ? (
                      <Button variant="secondary" size="sm" fullWidth className="fk-add-btn disabled" disabled>
                        Out of Stock
                      </Button>
                    ) : qtyInCart === 0 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        fullWidth
                        className="fk-add-btn"
                        leftIcon={<Plus size={16} />}
                        onClick={() => updateCartQty(prod, 1)}
                      >
                        Add Item
                      </Button>
                    ) : (
                      <div className="fk-stepper" role="group" aria-label={`Quantity for ${prod.name}`}>
                        <Button
                          variant="icon"
                          size="sm"
                          onClick={() => updateCartQty(prod, -1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={15} />
                        </Button>
                        <span>{qtyInCart}</span>
                        <Button
                          variant="icon"
                          size="sm"
                          onClick={() => updateCartQty(prod, 1)}
                          disabled={qtyInCart >= stock}
                          aria-label="Increase quantity"
                        >
                          <Plus size={15} />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── CART SHEET & STICKY BOTTOM CART BAR ─── */}
      {cartSheetOpen && cartDetails.totalItems > 0 && (
        <div className="cart-sheet-backdrop" onClick={() => setCartSheetOpen(false)}>
          <div className="cart-sheet-panel glass" onClick={(e) => e.stopPropagation()}>
            <div className="cart-sheet-header">
              <h3>Your Cart ({cartDetails.totalItems} items)</h3>
              <Button variant="ghost" size="sm" onClick={() => setCartSheetOpen(false)}>
                Close
              </Button>
            </div>
            <div className="cart-sheet-items">
              {cartDetails.items.map((item) => (
                <div key={item.product.id} className="cart-sheet-row">
                  <div>
                    <strong>{item.product.name}</strong>
                    <span>₹{item.unitPrice} × {item.quantity}</span>
                  </div>
                  <strong>₹{item.lineTotal}</strong>
                </div>
              ))}
            </div>
            <div className="cart-sheet-footer">
              <div>
                <span>Total Payable</span>
                <strong>₹{cartDetails.totalAmount}</strong>
              </div>
              <Button
                variant="primary"
                rightIcon={<ArrowRight size={16} />}
                onClick={() => {
                  setCartSheetOpen(false);
                  handleStartCheckout();
                }}
              >
                Proceed to Checkout
              </Button>
            </div>
          </div>
        </div>
      )}

      {cartDetails.totalItems > 0 && (
        <div className="sticky-cart-bar-wrap">
          <div className="sticky-cart-bar">
            <Button
              variant="ghost"
              size="sm"
              className="cart-bar-info cart-bar-trigger"
              leftIcon={<ShoppingBag size={20} />}
              onClick={() => setCartSheetOpen((s) => !s)}
            >
              <span>
                <strong>
                  {cartDetails.totalItems} {cartDetails.totalItems === 1 ? 'item' : 'items'}
                </strong>{' '}
                - <strong>₹{cartDetails.totalAmount}</strong>
              </span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="btn-cart-checkout"
              rightIcon={<ArrowRight size={16} />}
              onClick={handleStartCheckout}
            >
              Checkout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
