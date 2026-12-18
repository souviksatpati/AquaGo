// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Delivery Partner Order Details (Mobile-First, 10s Polling)
// ═══════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Phone,
  MapPin,
  CheckCircle2,
  XCircle,
  Truck,
  Bell,
  Package,
  Banknote,
  Calendar,
  ExternalLink,
  Navigation,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiPartner } from '../../services/api';
import PartnerPendingScreen from './PartnerPendingScreen';
import LocationMapPicker from '../../components/LocationMapPicker';
import { Button } from '../../components/ui';
import type { Order, NotificationType } from '../../types';

interface PartnerDashboardProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

type PartnerTab = 'assigned' | 'active' | 'completed';

export default function PartnerDashboard({ onNotify }: PartnerDashboardProps) {
  const { partner, refreshSessions, updatePartnerSession } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState<boolean>(partner?.isOnline ?? false);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [activeTab, setActiveTab] = useState<PartnerTab>('assigned');
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [newAssignmentAlert, setNewAssignmentAlert] = useState(false);
  const [codConfirmOrderId, setCodConfirmOrderId] = useState<string | null>(null);

  const prevAssignedIdsRef = useRef<Set<string>>(new Set());
  const isFirstFetchRef = useRef(true);

  const partnerStatus = String(partner?.status || 'pending').toLowerCase();
  const isApprovedAndActive = partnerStatus === 'approved' && partner?.isActive !== false;

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!isApprovedAndActive) return;
      if (!silent) setLoading(true);
      try {
        const [dashRes, ordRes] = await Promise.all([
          apiPartner.getDashboard().catch(() => null),
          apiPartner.getMyOrders(),
        ]);

        if (dashRes?.partner) {
          setIsOnline(Boolean(dashRes.partner.isOnline));
        }

        const fetched = ordRes.orders || [];
        setOrders(fetched);

        // Detect new ASSIGNED orders on polling
        const currentAssignedIds = new Set(
          fetched.filter((o) => o.status === 'ASSIGNED').map((o) => o.id)
        );
        if (!isFirstFetchRef.current) {
          let hasNew = false;
          for (const id of currentAssignedIds) {
            if (!prevAssignedIdsRef.current.has(id)) {
              hasNew = true;
              break;
            }
          }
          if (hasNew) {
            setNewAssignmentAlert(true);
            onNotify?.('New delivery assignment received!', 'info');
          }
        }
        prevAssignedIdsRef.current = currentAssignedIds;
        isFirstFetchRef.current = false;
      } catch (err: any) {
        if (!silent) onNotify?.(err.message || 'Failed to load orders.', 'error');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isApprovedAndActive, onNotify]
  );

  // Initial fetch + 10s polling for new assignments (or approval status when pending)
  useEffect(() => {
    if (!isApprovedAndActive) {
      setLoading(false);
      const pollStatus = async () => {
        try {
          const res = await apiPartner.getProfile();
          if (res?.partner) {
            updatePartnerSession(res.partner);
            if (String(res.partner.status).toLowerCase() === 'approved' && res.partner.isActive !== false) {
              onNotify?.('Your delivery partner application was approved!', 'success');
            }
          }
        } catch {
          // ignore transient poll error
        }
      };
      pollStatus();
      const statusInterval = setInterval(pollStatus, 10000);
      return () => clearInterval(statusInterval);
    }
    fetchOrders(false);
    const interval = setInterval(() => fetchOrders(true), 10000);
    return () => clearInterval(interval);
  }, [isApprovedAndActive, fetchOrders, updatePartnerSession, onNotify]);

  if (!isApprovedAndActive) {
    return <PartnerPendingScreen onNotify={onNotify} />;
  }

  const handleToggleOnline = async () => {
    if (togglingOnline) return;
    setTogglingOnline(true);
    try {
      const res = await apiPartner.toggleOnline(!isOnline);
      setIsOnline(res.isOnline);
      refreshSessions();
      onNotify?.(
        res.isOnline
          ? 'You are now ONLINE and ready to receive orders.'
          : 'You are now OFFLINE. No new assignments will arrive.',
        res.isOnline ? 'success' : 'info'
      );
      if (res.isOnline) {
        // Refresh orders immediately in case pending queue assigned an order
        setTimeout(() => fetchOrders(true), 600);
      }
    } catch (err: any) {
      onNotify?.(err.message || 'Failed to update availability.', 'error');
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleAccept = async (orderId: string) => {
    setActioningId(orderId);
    try {
      const res = await apiPartner.acceptOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setNewAssignmentAlert(false);
      onNotify?.('Order accepted! Ready to start delivery.', 'success');
      setActiveTab('active');
    } catch (err: any) {
      onNotify?.(err.message || 'Could not accept order.', 'error');
    } finally {
      setActioningId(null);
    }
  };

  const handleReject = async (orderId: string) => {
    setActioningId(orderId);
    try {
      await apiPartner.rejectOrder(orderId, 'Partner declined assignment');
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      onNotify?.('Order rejected and returned to queue.', 'info');
    } catch (err: any) {
      onNotify?.(err.message || 'Could not reject order.', 'error');
    } finally {
      setActioningId(null);
    }
  };

  const handleStartDelivery = async (orderId: string) => {
    setActioningId(orderId);
    try {
      const res = await apiPartner.startDelivery(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      onNotify?.('Delivery started (Out for Delivery).', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Could not start delivery.', 'error');
    } finally {
      setActioningId(null);
    }
  };

  const handleMarkDelivered = async (order: Order, cashConfirmed: boolean) => {
    const isCOD =
      String(order.payment?.method || order.paymentMode || 'COD').toUpperCase() === 'COD';
    if (isCOD && !cashConfirmed) {
      setCodConfirmOrderId(order.id);
      return;
    }
    setActioningId(order.id);
    try {
      const res = await apiPartner.completeDelivery(order.id, { cashCollected: true });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      setCodConfirmOrderId(null);
      onNotify?.('Order marked as Delivered!', 'success');
    } catch (err: any) {
      onNotify?.(err.message || 'Could not complete delivery.', 'error');
    } finally {
      setActioningId(null);
    }
  };

  const assignedOrders = orders.filter((o) => o.status === 'ASSIGNED');
  const activeOrders = orders.filter((o) =>
    ['ACCEPTED', 'OUT_FOR_DELIVERY'].includes(o.status)
  );
  const completedOrders = orders.filter((o) =>
    ['DELIVERED', 'CANCELLED'].includes(o.status)
  );

  const displayedOrders =
    activeTab === 'assigned'
      ? assignedOrders
      : activeTab === 'active'
        ? activeOrders
        : completedOrders;

  const getMapsUrl = (order: Order) => {
    if (typeof order.deliveryLat === 'number' && typeof order.deliveryLng === 'number') {
      return `https://www.google.com/maps/search/?api=1&query=${order.deliveryLat},${order.deliveryLng}`;
    }
    const query = [order.deliveryAddress, order.deliveryArea, order.pincode]
      .filter(Boolean)
      .join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  };

  return (
    <div className="partner-page-wrap">
      {/* ─── TOP AVAILABILITY BAR ─── */}
      <section className={`partner-availability-bar glass ${isOnline ? 'is-online' : 'is-offline'}`}>
        <div className="avail-info">
          <div className="avail-status-row">
            <span className={`avail-dot ${isOnline ? 'online' : 'offline'}`} />
            <strong>{isOnline ? 'Available / Online' : 'Offline'}</strong>
          </div>
          <p>
            {isOnline
              ? 'You can receive automatic delivery assignments.'
              : 'Go online to receive new delivery orders.'}
          </p>
        </div>

        <Button
          variant={isOnline ? 'primary' : 'secondary'}
          className={`avail-toggle-btn ${isOnline ? 'online' : 'offline'}`}
          onClick={handleToggleOnline}
          loading={togglingOnline}
        >
          {togglingOnline ? 'Updating…' : isOnline ? 'Go Offline' : 'Go Online'}
        </Button>
      </section>

      {/* New Assignment Poll Alert */}
      {newAssignmentAlert && assignedOrders.length > 0 && (
        <div
          className="partner-new-alert"
          role="alert"
          onClick={() => {
            setActiveTab('assigned');
            setNewAssignmentAlert(false);
          }}
        >
          <Bell size={18} />
          <span>
            <strong>New Assignment!</strong> You have {assignedOrders.length} order(s) waiting for acceptance.
          </span>
        </div>
      )}

      {/* ─── ORDER TABS: Assigned | Active | Completed ─── */}
      <div className="partner-tabs-bar" role="tablist">
        <Button
          role="tab"
          aria-selected={activeTab === 'assigned'}
          variant={activeTab === 'assigned' ? 'primary' : 'ghost'}
          size="sm"
          className={`partner-tab-btn ${activeTab === 'assigned' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('assigned');
            setNewAssignmentAlert(false);
          }}
        >
          Assigned ({assignedOrders.length})
        </Button>
        <Button
          role="tab"
          aria-selected={activeTab === 'active'}
          variant={activeTab === 'active' ? 'primary' : 'ghost'}
          size="sm"
          className={`partner-tab-btn ${activeTab === 'active' ? 'active' : ''}`}
          onClick={() => setActiveTab('active')}
        >
          Active ({activeOrders.length})
        </Button>
        <Button
          role="tab"
          aria-selected={activeTab === 'completed'}
          variant={activeTab === 'completed' ? 'primary' : 'ghost'}
          size="sm"
          className={`partner-tab-btn ${activeTab === 'completed' ? 'active' : ''}`}
          onClick={() => setActiveTab('completed')}
        >
          Completed ({completedOrders.length})
        </Button>
      </div>

      {/* ─── ORDERS LIST ─── */}
      {loading ? (
        <div className="skeleton-list">
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="portal-card glass empty-state-box">
          <Package size={38} className="text-sky-500" />
          <h3>
            {activeTab === 'assigned'
              ? 'No assigned orders waiting'
              : activeTab === 'active'
                ? 'No active deliveries'
                : 'No completed orders yet'}
          </h3>
          <p>
            {activeTab === 'assigned' && !isOnline
              ? 'Toggle your status to Online above to receive new delivery assignments.'
              : 'New orders assigned to you will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="partner-orders-stack">
          {displayedOrders.map((order) => {
            const amount =
              order.totalAmountPaise !== undefined
                ? order.totalAmountPaise / 100
                : order.totalAmount || 0;
            const payMethod = String(order.payment?.method || order.paymentMode || 'COD').toUpperCase();
            const payStatus = String(order.payment?.status || order.paymentStatus || 'PENDING').toUpperCase();
            const isCOD = payMethod === 'COD';
            const isBusy = actioningId === order.id;

            return (
              <article key={order.id} className="partner-order-card glass">
                <div className="p-order-head">
                  <div>
                    <strong className="p-order-id">{order.orderNumber || order.id}</strong>
                    <span className="p-order-date">
                      <Calendar size={12} />{' '}
                      {new Date(order.createdAt || Date.now()).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <span className={`order-status-pill status-${order.status.toLowerCase()}`}>
                    {order.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* Customer / Dealer Info + Tap to Call */}
                <div className="p-customer-row">
                  <div>
                    <span className="p-label">
                      {order.orderType === 'DEALER' ? 'Dealer (Wholesale)' : 'Customer'}
                    </span>
                    <strong>{order.dealerBusinessName || order.customerName || 'Customer'}</strong>
                    {order.orderType === 'DEALER' && order.dealerContactName && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Contact: {order.dealerContactName}
                      </div>
                    )}
                  </div>
                  {order.customerPhone && (
                    <a href={`tel:${order.customerPhone}`} className="p-call-btn">
                      <Phone size={15} /> {order.customerPhone}
                    </a>
                  )}
                </div>

                {/* Delivery Address + Map Pin + Navigate / Call */}
                <div className="p-address-box">
                  <div className="p-address-text">
                    <MapPin size={15} className="text-sky-500" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      {order.deliveryAddress}
                      {order.deliveryArea ? `, ${order.deliveryArea}` : ''}
                      {order.pincode ? ` — ${order.pincode}` : ''}
                    </span>
                  </div>
                  <div className="p-address-actions">
                    {order.customerPhone && (
                      <a href={`tel:${order.customerPhone}`} className="p-maps-link">
                        <Phone size={13} /> Call
                      </a>
                    )}
                    <a
                      href={order.mapsDirectionsUrl || getMapsUrl(order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-maps-link p-navigate-btn"
                    >
                      <Navigation size={13} /> Navigate <ExternalLink size={12} />
                    </a>
                  </div>
                </div>

                {typeof (order.latitude ?? order.deliveryLat) === 'number' &&
                  typeof (order.longitude ?? order.deliveryLng) === 'number' && (
                    <div className="p-map-preview">
                      <LocationMapPicker
                        latitude={order.latitude ?? order.deliveryLat}
                        longitude={order.longitude ?? order.deliveryLng}
                        interactive={false}
                        height={150}
                      />
                    </div>
                  )}

                {/* Products & Amount */}
                <div className="p-items-amount-row">
                  <div className="p-items-list">
                    {(order.items || []).map((it, i) => (
                      <span key={i} className="p-item-tag">
                        {it.quantity}× {it.productName}
                      </span>
                    ))}
                  </div>
                  <div className="p-amount-box">
                    <strong>₹{amount}</strong>
                    <span className="p-pay-badge">
                      <Banknote size={12} /> {payMethod} • {payStatus}
                    </span>
                  </div>
                </div>

                {/* Valid Transitions Only — Large Touch-Friendly Buttons */}
                {order.status === 'ASSIGNED' && (
                  <div className="p-actions-row">
                    <Button
                      variant="primary"
                      size="lg"
                      className="p-btn-lg"
                      loading={isBusy}
                      onClick={() => handleAccept(order.id)}
                      leftIcon={<CheckCircle2 size={18} />}
                    >
                      {isBusy ? 'Processing…' : 'Accept Order'}
                    </Button>
                    <Button
                      variant="danger"
                      size="lg"
                      className="p-btn-lg"
                      disabled={isBusy}
                      onClick={() => handleReject(order.id)}
                      leftIcon={<XCircle size={18} />}
                    >
                      Reject
                    </Button>
                  </div>
                )}

                {order.status === 'ACCEPTED' && (
                  <div className="p-actions-row">
                    <Button
                      variant="primary"
                      size="lg"
                      className="p-btn-lg"
                      loading={isBusy}
                      onClick={() => handleStartDelivery(order.id)}
                      leftIcon={<Truck size={18} />}
                    >
                      {isBusy ? 'Starting…' : 'Start Delivery'}
                    </Button>
                  </div>
                )}

                {order.status === 'OUT_FOR_DELIVERY' && (
                  <div className="p-deliver-box">
                    {codConfirmOrderId === order.id && isCOD ? (
                      <div className="cod-confirm-panel">
                        <p>
                          Confirm you have collected <strong>₹{amount}</strong> cash from the customer?
                        </p>
                        <div className="p-actions-row">
                          <Button
                            variant="primary"
                            size="lg"
                            className="p-btn-lg"
                            loading={isBusy}
                            onClick={() => handleMarkDelivered(order, true)}
                            leftIcon={<CheckCircle2 size={18} />}
                          >
                            {isBusy ? 'Completing…' : `Yes, Cash Collected (₹${amount})`}
                          </Button>
                          <Button
                            variant="ghost"
                            size="lg"
                            className="p-btn-lg"
                            onClick={() => setCodConfirmOrderId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="primary"
                        size="lg"
                        className="p-btn-lg"
                        loading={isBusy}
                        onClick={() => handleMarkDelivered(order, !isCOD)}
                        leftIcon={<CheckCircle2 size={18} />}
                      >
                        {isBusy ? 'Completing…' : 'Mark Delivered'}
                      </Button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
