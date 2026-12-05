import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHero from '../components/PageHero';
import SizeSelector from '../components/SizeSelector';
import QuantityControl from '../components/QuantityControl';
import Modal from '../components/Modal';
import { products } from '../data/products';
import { deliverySlots } from '../data/services';
import { generateOrderId, saveOrder, addBill } from '../services/storage';
import { formatDate, getTomorrowDate } from '../services/utils';
import type { Product, NotificationType } from '../types';

interface OrderPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function OrderPage({ onNotify }: OrderPageProps) {
  const navigate = useNavigate();
  const [selectedProduct, setSelectedProduct] = useState<Product>(products[0]);
  const [qty, setQty] = useState(1);
  const [deliveryDate, setDeliveryDate] = useState(getTomorrowDate());
  const [timeSlot, setTimeSlot] = useState(deliverySlots[0].value);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [orderId, setOrderId] = useState('');

  const total = useMemo(() => qty * selectedProduct.price, [qty, selectedProduct.price]);
  const tomorrow = getTomorrowDate();

  const handleSelectSize = (product: Product) => {
    setSelectedProduct(product);
  };

  const placeOrder = () => {
    if (!address.trim()) return onNotify('Please enter your delivery address!', 'error');
    if (!city.trim()) return onNotify('Please enter your city & pincode!', 'error');
    if (!deliveryDate) return onNotify('Please select a delivery date!', 'error');

    const newOrderId = generateOrderId();
    const order = {
      id: newOrderId,
      qty,
      size: selectedProduct.size,
      price: selectedProduct.price,
      total,
      addr: `${address.trim()}, ${city.trim()}`,
      date: deliveryDate,
      slot: timeSlot || '7:00 AM – 10:00 AM',
      notes: notes.trim() || undefined,
      status: 'Order Placed' as const,
      timestamp: new Date().toISOString(),
    };

    saveOrder(order);
    addBill({
      id: newOrderId,
      desc: `${qty}× ${selectedProduct.size}L Water Jar`,
      amount: total,
      status: 'pending',
    });

    setOrderId(newOrderId);
    setShowModal(true);
    onNotify(`Order ${newOrderId} placed successfully! 🎉`);
  };

  return (
    <>
      <PageHero title="Order Water Jars 🛒" subtitle="Fresh, pure water at your doorstep" />

      <section className="section-pad">
        <div className="container">
          <div className="order-layout">
            {/* Order Form */}
            <div className="order-form glass">
              <h2>Configure Your Order</h2>

              {/* Jar Size */}
              <div className="form-group">
                <label>Jar Size</label>
                <SizeSelector
                  products={products}
                  selectedSize={selectedProduct.size}
                  onSelect={handleSelectSize}
                />
              </div>

              {/* Quantity */}
              <div className="form-group">
                <label>Number of Jars</label>
                <QuantityControl value={qty} min={1} max={20} onChange={setQty} />
              </div>

              {/* Delivery Date */}
              <div className="form-group">
                <label>Delivery Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={deliveryDate}
                  min={tomorrow}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>

              {/* Time Slot */}
              <div className="form-group">
                <label>Preferred Time Slot</label>
                <select
                  className="form-input"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                >
                  {deliverySlots.map((slot) => (
                    <option key={slot.value} value={slot.value}>{slot.label}</option>
                  ))}
                </select>
              </div>

              {/* Address */}
              <div className="form-group">
                <label>Delivery Address</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Flat/House No., Building Name"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                <input
                  type="text"
                  className="form-input mt-sm"
                  placeholder="City, Pincode"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              {/* Special Instructions */}
              <div className="form-group">
                <label>Special Instructions (optional)</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="e.g. Leave at security, ring doorbell..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Order Summary */}
            <div className="order-summary glass">
              <h2>Order Summary</h2>
              <div className="summary-row">
                <span>Jar Size</span><span>{selectedProduct.size}L</span>
              </div>
              <div className="summary-row">
                <span>Quantity</span><span>{qty} jar{qty > 1 ? 's' : ''}</span>
              </div>
              <div className="summary-row">
                <span>Price per jar</span><span>₹{selectedProduct.price}</span>
              </div>
              <div className="summary-row">
                <span>Delivery Fee</span><span>₹0 (Free)</span>
              </div>
              <div className="summary-divider"></div>
              <div className="summary-row total">
                <span>Total</span><span>₹{total}</span>
              </div>
              <button className="btn-primary btn-block" onClick={placeOrder}>
                Place Order 🎉
              </button>
              <p className="note">✓ Free delivery on all orders above ₹50</p>
            </div>
          </div>
        </div>
      </section>

      {/* Order Success Modal */}
      <Modal id="orderModal" visible={showModal} onClose={() => setShowModal(false)}>
        <div className="success-anim">✅</div>
        <h2>Order Placed!</h2>
        <p>{qty}× {selectedProduct.size}L jar{qty > 1 ? 's' : ''} to be delivered on {formatDate(deliveryDate)}.</p>
        <div className="order-id-box">Order ID: {orderId}</div>
        <div className="modal-btns">
          <button className="btn-primary" onClick={() => { setShowModal(false); navigate('/track'); }}>
            Track Order 🚚
          </button>
          <button className="btn-outline" onClick={() => setShowModal(false)}>Continue</button>
        </div>
      </Modal>
    </>
  );
}
