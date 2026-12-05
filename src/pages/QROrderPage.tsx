import { useState } from 'react';
import PageHero from '../components/PageHero';
import QuantityControl from '../components/QuantityControl';
import Modal from '../components/Modal';
import { generateOrderId, saveOrder, addBill } from '../services/storage';
import type { NotificationType } from '../types';

interface QROrderPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function QROrderPage({ onNotify }: QROrderPageProps) {
  const [phone, setPhone] = useState('');
  const [qty, setQty] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [orderInfo, setOrderInfo] = useState({ id: '', message: '' });

  const handleOrder = () => {
    if (!phone.trim() || phone.trim().length < 10) {
      return onNotify('Please enter a valid phone number', 'error');
    }

    const orderId = generateOrderId();
    const total = qty * 60;

    saveOrder({
      id: orderId,
      qty,
      size: 20,
      price: 60,
      total,
      addr: 'QR Order (Address via SMS)',
      date: new Date().toISOString().split('T')[0],
      slot: 'Within 2 Hours',
      phone: phone.trim(),
      status: 'Order Placed',
      timestamp: new Date().toISOString(),
    });

    addBill({
      id: orderId,
      desc: `QR Order: ${qty}× 20L Jar`,
      amount: total,
      status: 'pending',
    });

    setOrderInfo({
      id: orderId,
      message: `${qty}× 20L jar${qty > 1 ? 's' : ''} ordered via QR. Total: ₹${total}`,
    });
    setShowModal(true);
    onNotify(`QR Order placed! ID: ${orderId}`);
  };

  const handleDownloadQR = () => {
    onNotify('QR Code downloaded! 📲');
  };

  return (
    <>
      <PageHero title="QR-Based Ordering 📲" subtitle="Scan & order in seconds" />

      <section className="section-pad">
        <div className="container">
          <div className="qr-layout">
            {/* QR Card */}
            <div className="qr-card glass">
              <div className="qr-header">
                <h2>Scan to Order</h2>
                <p>Use any UPI or camera app</p>
              </div>
              <div className="qr-code-wrap">
                <div className="qr-code">
                  <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" className="qr-svg">
                    {/* Finder patterns */}
                    <rect x="10" y="10" width="60" height="60" fill="none" stroke="currentColor" strokeWidth="8"/>
                    <rect x="26" y="26" width="28" height="28" fill="currentColor"/>
                    <rect x="130" y="10" width="60" height="60" fill="none" stroke="currentColor" strokeWidth="8"/>
                    <rect x="146" y="26" width="28" height="28" fill="currentColor"/>
                    <rect x="10" y="130" width="60" height="60" fill="none" stroke="currentColor" strokeWidth="8"/>
                    <rect x="26" y="146" width="28" height="28" fill="currentColor"/>
                    {/* Data modules */}
                    <rect x="80" y="10" width="8" height="8" fill="currentColor"/>
                    <rect x="96" y="10" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="10" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="26" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="26" width="8" height="8" fill="currentColor"/>
                    <rect x="88" y="34" width="8" height="8" fill="currentColor"/>
                    <rect x="104" y="34" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="42" width="8" height="8" fill="currentColor"/>
                    <rect x="96" y="50" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="58" width="8" height="8" fill="currentColor"/>
                    <rect x="88" y="58" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="58" width="8" height="8" fill="currentColor"/>
                    {/* Center area */}
                    <rect x="80" y="80" width="8" height="8" fill="currentColor"/>
                    <rect x="96" y="80" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="80" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="96" width="8" height="8" fill="currentColor"/>
                    <rect x="104" y="96" width="8" height="8" fill="currentColor"/>
                    <rect x="88" y="104" width="8" height="8" fill="currentColor"/>
                    <rect x="96" y="104" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="112" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="112" width="8" height="8" fill="currentColor"/>
                    {/* Bottom rows */}
                    <rect x="80" y="130" width="8" height="8" fill="currentColor"/>
                    <rect x="96" y="130" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="130" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="146" width="8" height="8" fill="currentColor"/>
                    <rect x="104" y="146" width="8" height="8" fill="currentColor"/>
                    <rect x="88" y="154" width="8" height="8" fill="currentColor"/>
                    <rect x="80" y="162" width="8" height="8" fill="currentColor"/>
                    <rect x="96" y="162" width="8" height="8" fill="currentColor"/>
                    <rect x="112" y="162" width="8" height="8" fill="currentColor"/>
                    <rect x="130" y="80" width="8" height="8" fill="currentColor"/>
                    <rect x="146" y="80" width="8" height="8" fill="currentColor"/>
                    <rect x="162" y="80" width="8" height="8" fill="currentColor"/>
                    <rect x="138" y="88" width="8" height="8" fill="currentColor"/>
                    <rect x="162" y="88" width="8" height="8" fill="currentColor"/>
                    <rect x="130" y="96" width="8" height="8" fill="currentColor"/>
                    <rect x="154" y="104" width="8" height="8" fill="currentColor"/>
                    <rect x="130" y="112" width="8" height="8" fill="currentColor"/>
                    <rect x="146" y="112" width="8" height="8" fill="currentColor"/>
                    {/* Logo center */}
                    <rect x="88" y="88" width="24" height="24" rx="4" fill="var(--primary)" opacity="0.9"/>
                    <text x="100" y="106" textAnchor="middle" fontSize="16" fill="white">💧</text>
                  </svg>
                </div>
                <div className="qr-scanner-line"></div>
              </div>
              <div className="qr-info">
                <p className="qr-brand">AquaGo Quick Order</p>
                <p className="qr-upi">aquago@upi</p>
              </div>
              <button className="btn-outline btn-sm" onClick={handleDownloadQR}>
                ⬇️ Download QR
              </button>
            </div>

            {/* Instructions + Quick Order */}
            <div className="qr-right">
              <div className="qr-steps glass">
                <h3>How to Order via QR</h3>
                {[
                  { num: 1, title: 'Open Camera App', desc: "Use your phone's camera or any QR scanner app" },
                  { num: 2, title: 'Scan the QR Code', desc: 'Point camera at the QR code on the left' },
                  { num: 3, title: 'Confirm Your Order', desc: 'Select jars, enter address and pay' },
                  { num: 4, title: 'Receive Confirmation', desc: 'Get instant order confirmation via SMS & WhatsApp' },
                ].map((step) => (
                  <div className="qr-step-item" key={step.num}>
                    <div className="qr-step-num">{step.num}</div>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Order Form */}
              <div className="quick-order glass">
                <h3>Quick Order (Without Scanning)</h3>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="+91 XXXXX XXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Number of 20L Jars</label>
                  <QuantityControl value={qty} min={1} max={10} onChange={setQty} />
                </div>
                <button className="btn-primary btn-block" onClick={handleOrder}>
                  Confirm Quick Order ⚡
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QR Order Success Modal */}
      <Modal id="qrModal" visible={showModal} onClose={() => setShowModal(false)}>
        <div className="success-anim qr-success">📲</div>
        <h2>Order Confirmed via QR!</h2>
        <p>{orderInfo.message}</p>
        <div className="order-id-box">Order ID: {orderInfo.id}</div>
        <div className="qr-confirm-detail">
          <span>📞 SMS sent to your number</span>
          <span>💬 WhatsApp confirmation sent</span>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(false)}>Done! 🎉</button>
      </Modal>
    </>
  );
}
