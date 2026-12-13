import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiCustomer } from '../../services/api';
import BillsOrdersView from '../../components/portal/BillsOrdersView';
import type { Order, NotificationType } from '../../types';

interface PortalBillsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function PortalBillsPage({ onNotify }: PortalBillsPageProps) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiCustomer.getOrders();
        setOrders(res.orders || []);
      } catch (err: any) {
        if (!silent) onNotify?.(err?.message || 'Failed to load orders.', 'error');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    fetchOrders(false);
    const interval = setInterval(() => fetchOrders(true), 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleCancelOrder = async (orderId: string) => {
    if (cancellingId) return;
    setCancellingId(orderId);
    try {
      const res = await apiCustomer.cancelOrder(orderId, 'Cancelled by customer');
      onNotify?.('Order cancelled and stock restored.', 'info');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not cancel order.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <BillsOrdersView
      title="My Bills & Orders"
      subtitle="View your order history, live delivery status, partner contact, and printable bills."
      orders={orders}
      loading={loading}
      onRefresh={() => fetchOrders(false)}
      onOrderNow={() => navigate('/portal')}
      onCancelOrder={handleCancelOrder}
      cancellingId={cancellingId}
    />
  );
}
