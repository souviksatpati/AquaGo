import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiDealer } from '../../services/api';
import BillsOrdersView from '../../components/portal/BillsOrdersView';
import type { Order, NotificationType } from '../../types';

interface DealerBillsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function DealerBillsPage({ onNotify }: DealerBillsPageProps) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiDealer.getOrders();
        setOrders(res.orders || []);
      } catch (err: any) {
        if (!silent) onNotify?.(err?.message || 'Failed to load dealer bills.', 'error');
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

  return (
    <BillsOrdersView
      title="My Wholesale Orders & Bills"
      subtitle="Live wholesale order history, partner contact, and printable invoices."
      orders={orders}
      loading={loading}
      onRefresh={() => fetchOrders(false)}
      onOrderNow={() => navigate('/dealer')}
      isDealer
    />
  );
}
