import { useState, useEffect } from 'react';
import { Receipt, Package } from 'lucide-react';
import { apiDealer } from '../../services/api';
import type { Order, Bill, NotificationType } from '../../types';

interface DealerBillsPageProps {
  onNotify?: (msg: string, type?: NotificationType) => void;
}

export default function DealerBillsPage({ onNotify }: DealerBillsPageProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const [ordRes, billRes] = await Promise.all([apiDealer.getOrders(), apiDealer.getBills()]);
        if (!mounted) return;
        setOrders(ordRes.orders || []);
        setBills(billRes.bills || []);
      } catch (err: any) {
        onNotify?.(err?.message || 'Failed to load dealer bills', 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="portal-page-wrap">
      <div className="portal-page-header">
        <h1>My Wholesale Orders & Bills</h1>
        <p>Live wholesale order history and billing status</p>
      </div>

      {loading ? (
        <div className="portal-loading-state">
          <div className="spin-ring" />
          <p>Loading wholesale bills…</p>
        </div>
      ) : orders.length === 0 && bills.length === 0 ? (
        <div className="portal-empty-state glass">
          <Receipt size={40} />
          <h3>No wholesale orders yet</h3>
          <p>Your wholesale orders and invoices will appear here once placed.</p>
        </div>
      ) : (
        <div className="bills-cards-list">
          {orders.map((order) => (
            <article key={order.id} className="portal-card glass bill-item-card">
              <div className="bill-card-top">
                <div>
                  <strong>{order.orderNumber || order.id}</strong>
                  <span className="bill-date">{new Date(order.createdAt || Date.now()).toLocaleDateString()}</span>
                </div>
                <span className={`status-pill status-${String(order.status).toLowerCase()}`}>
                  {String(order.status).replace(/_/g, ' ')}
                </span>
              </div>
              <div className="bill-card-items">
                <Package size={15} />
                <span>
                  {order.items?.map((i) => `${i.productName} × ${i.quantity}`).join(', ') || 'Items'}
                </span>
              </div>
              <div className="bill-card-bottom">
                <span>Delivery: {order.deliveryAddress}</span>
                <strong>₹{((order.totalAmountPaise ?? (order.totalAmount || 0) * 100) / 100).toFixed(0)}</strong>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
