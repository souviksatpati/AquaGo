import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { loadBills, getBillStats } from '../services/storage';
import { formatDate, capitalize } from '../services/utils';
import type { Bill, BillStatus, NotificationType } from '../types';

interface BillsPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
  onPayBill: (amount: number, billId: string) => void;
}

export default function BillsPage({ onNotify, onPayBill }: BillsPageProps) {
  const navigate = useNavigate();
  const [bills] = useState<Bill[]>(() => loadBills());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | BillStatus>('all');

  const stats = useMemo(() => getBillStats(bills), [bills]);

  const filteredBills = useMemo(() => {
    let result = bills;
    if (filterStatus !== 'all') {
      result = result.filter((b) => b.status === filterStatus);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (b) =>
          b.id.toLowerCase().includes(q) ||
          b.date.includes(q) ||
          b.desc.toLowerCase().includes(q)
      );
    }
    return result;
  }, [bills, filterStatus, searchQuery]);

  const handlePayBill = (billId: string, amount: number) => {
    onPayBill(amount, billId);
    navigate('/payment');
    onNotify(`Paying Bill ${billId} – ₹${amount}`);
  };

  const handlePayAll = () => {
    const pending = bills.filter((b) => b.status !== 'paid');
    if (!pending.length) return onNotify('No pending bills!', 'error');
    const total = pending.reduce((a, b) => a + b.amount, 0);
    onPayBill(total, '');
    navigate('/payment');
    onNotify(`Paying all ${pending.length} pending bills – ₹${total}`);
  };

  return (
    <>
      <PageHero title="Pending Bills 🧾" subtitle="Manage and pay your outstanding bills" />

      <section className="section-pad">
        <div className="container">
          {/* Summary Cards */}
          <div className="bill-summary">
            <div className="bill-stat glass">
              <span className="bill-stat-icon">🧾</span>
              <div><strong>{stats.total}</strong><p>Total Bills</p></div>
            </div>
            <div className="bill-stat glass">
              <span className="bill-stat-icon">⏳</span>
              <div><strong>{stats.pending}</strong><p>Pending</p></div>
            </div>
            <div className="bill-stat glass">
              <span className="bill-stat-icon">💰</span>
              <div><strong>₹{stats.due.toLocaleString()}</strong><p>Amount Due</p></div>
            </div>
            <div className="bill-stat glass">
              <span className="bill-stat-icon">✅</span>
              <div><strong>{stats.paid}</strong><p>Paid</p></div>
            </div>
          </div>

          {/* Filter & Search */}
          <div className="bills-toolbar glass">
            <input
              type="text"
              className="form-input search-input"
              placeholder="🔍 Search by Bill ID or Date..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="form-input filter-select"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | BillStatus)}
            >
              <option value="all">All Bills</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </select>
            <button className="btn-primary" onClick={handlePayAll}>Pay All Pending</button>
          </div>

          {/* Bills Table */}
          <div className="table-wrap glass">
            <table className="bills-table">
              <thead>
                <tr>
                  <th>Bill ID</th>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredBills.map((bill) => (
                  <tr key={bill.id}>
                    <td><strong>{bill.id}</strong></td>
                    <td>{formatDate(bill.date)}</td>
                    <td>{bill.desc}</td>
                    <td><strong>₹{bill.amount.toLocaleString()}</strong></td>
                    <td>
                      <span className={`bill-status status-${bill.status}`}>
                        {capitalize(bill.status)}
                      </span>
                    </td>
                    <td>
                      {bill.status !== 'paid' ? (
                        <button
                          className="pay-now-btn"
                          onClick={() => handlePayBill(bill.id, bill.amount)}
                        >
                          Pay Now
                        </button>
                      ) : (
                        <button className="pay-now-btn" disabled>Paid ✓</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredBills.length === 0 && (
              <div className="no-bills">
                <p>🎉 No bills match your search!</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
