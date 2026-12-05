// ═══════════════════════════════════════════
//  AquaGo – Admin Customers Directory
// ═══════════════════════════════════════════

import { useState, useEffect, useMemo, useCallback } from 'react';
import { customerService, orderService } from '../../services';
import type { User, Order, NotificationType } from '../../types';
import Modal from '../../components/Modal';
import { formatDate } from '../../services/utils';

interface AdminCustomersPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function AdminCustomersPage({ onNotify }: AdminCustomersPageProps) {
  const [customers, setCustomers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // View Customer History Modal
  const [selectedCustomer, setSelectedCustomer] = useState<User | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      const list = await customerService.getCustomers();
      setCustomers(list);
    } catch {
      onNotify('Failed to fetch customers', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.toLowerCase().trim();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const handleViewCustomer = async (cust: User) => {
    setSelectedCustomer(cust);
    try {
      const orders = await orderService.getOrders(cust.id);
      setCustomerOrders(orders);
    } catch {
      setCustomerOrders([]);
    }
    setModalOpen(true);
  };

  if (loading) {
    return (
      <div className="portal-loading-state">
        <div className="spin-ring"></div>
        <p>Loading customer database…</p>
      </div>
    );
  }

  return (
    <div className="admin-page-flow">
      <div className="admin-header-row">
        <div>
          <h2>Customer Directory 👥</h2>
          <p>Verified client profiles, contact information, and delivery history.</p>
        </div>
      </div>

      <div className="admin-toolbar glass mt-md">
        <input
          type="text"
          className="form-input search-input"
          placeholder="🔍 Search customers by Name, Email, Phone, or Street..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="customer-count-badge">Total: {filteredCustomers.length} Users</span>
      </div>

      <div className="table-wrap glass mt-md">
        <table className="bills-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Contact Phone</th>
              <th>Delivery Address</th>
              <th>Profile Status</th>
              <th>Joined Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomers.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.name}</strong>
                  <div className="text-muted">{c.email}</div>
                </td>
                <td>{c.phone ? `📞 ${c.phone}` : <span className="text-muted">Not provided</span>}</td>
                <td className="addr-cell-truncate">{c.address ? `${c.address}, ${c.city || ''}` : <span className="text-muted">No address</span>}</td>
                <td>
                  <span className={`status-pill ${c.isProfileComplete ? 'status-delivered' : 'status-order-placed'}`}>
                    {c.isProfileComplete ? 'Verified ✓' : 'Incomplete'}
                  </span>
                </td>
                <td>{formatDate(c.createdAt)}</td>
                <td>
                  <button
                    className="pay-now-btn"
                    onClick={() => handleViewCustomer(c)}
                  >
                    View History 📜
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CUSTOMER DETAIL MODAL */}
      <Modal id="customerHistoryModal" visible={modalOpen} onClose={() => setModalOpen(false)}>
        <div className="admin-customer-modal-content">
          <h3>Customer Details: {selectedCustomer?.name}</h3>
          <p className="text-muted">Email: {selectedCustomer?.email} • Phone: {selectedCustomer?.phone || 'N/A'}</p>
          <p className="text-muted">Address: {selectedCustomer?.address}, {selectedCustomer?.city} ({selectedCustomer?.pincode})</p>

          <h4 className="mt-md">Order History ({customerOrders.length} Orders)</h4>
          <div className="customer-orders-mini-table mt-sm">
            {customerOrders.length > 0 ? (
              customerOrders.map((o) => (
                <div key={o.id} className="mini-order-row glass">
                  <div>
                    <strong>{o.id}</strong> • <small>{formatDate(o.date)}</small>
                    <p>{o.qty}× {o.size}L Jars • Total: ₹{o.total}</p>
                  </div>
                  <div>
                    <span className={`status-pill status-${o.status.toLowerCase().replace(/\s+/g, '-')}`}>
                      {o.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted">No prior orders placed by this customer.</p>
            )}
          </div>

          <div className="modal-btns mt-lg">
            <button className="btn-outline" onClick={() => setModalOpen(false)}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
