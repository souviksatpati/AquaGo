import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHero from '../components/PageHero';
import Modal from '../components/Modal';
import { upiApps } from '../data/services';
import { markLatestBillPaid } from '../services/storage';
import { generateTransactionRef, formatCardNumber, formatExpiry } from '../services/utils';
import type { PaymentMethod, NotificationType } from '../types';

interface PaymentPageProps {
  payAmount: number;
  payDescription: string;
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function PaymentPage({ payAmount, payDescription, onNotify }: PaymentPageProps) {
  const navigate = useNavigate();
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [selectedUpi, setSelectedUpi] = useState<string | null>(null);
  const [upiId, setUpiId] = useState('');
  const [cardNum, setCardNum] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [customAmt, setCustomAmt] = useState('');
  const [showProcessing, setShowProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [txnInfo, setTxnInfo] = useState({ amount: '', method: '', ref: '' });

  const displayAmount = customAmt ? parseInt(customAmt, 10) || 0 : payAmount;

  const processPayment = () => {
    if (method === 'upi') {
      if (!upiId.trim() || !upiId.includes('@')) {
        return onNotify('Please enter a valid UPI ID (e.g. name@upi)', 'error');
      }
    } else if (method === 'card') {
      const num = cardNum.replace(/\s/g, '');
      if (!num || num.length < 16) return onNotify('Please enter a valid card number', 'error');
      if (!cardExp || cardExp.length < 5) return onNotify('Please enter card expiry date', 'error');
      if (!cardCvv || cardCvv.length < 3) return onNotify('Please enter 3-digit CVV', 'error');
    }

    setShowProcessing(true);

    setTimeout(() => {
      setShowProcessing(false);
      const refId = generateTransactionRef();
      const methodLabel: Record<PaymentMethod, string> = {
        upi: 'UPI',
        card: 'Credit/Debit Card',
        cod: 'Cash on Delivery',
      };
      setTxnInfo({
        amount: `₹${displayAmount}`,
        method: methodLabel[method],
        ref: refId,
      });
      setShowSuccess(true);
      markLatestBillPaid();
      onNotify(`Payment of ₹${displayAmount} successful! 🎉`);
    }, 3000);
  };

  const handleCardNumChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCardNum(formatCardNumber(e.target.value));
  };

  const handleCardExpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCardExp(formatExpiry(e.target.value));
  };

  return (
    <>
      <PageHero title="Online Payment 💳" subtitle="Secure & fast checkout" />

      <section className="section-pad">
        <div className="container">
          <div className="payment-layout">
            {/* Amount Card */}
            <div className="pay-amount glass">
              <h3>Amount Due</h3>
              <div className="pay-amount-big">₹{displayAmount}</div>
              <p>{payDescription}</p>
              <div className="pay-divider"></div>
              <div className="pay-row"><span>Subtotal</span><span>₹{displayAmount}</span></div>
              <div className="pay-row"><span>Delivery</span><span>₹0</span></div>
              <div className="pay-row bold"><span>Total</span><span>₹{displayAmount}</span></div>
              <div className="pay-custom">
                <label>Or enter custom amount</label>
                <input
                  type="number"
                  className="form-input"
                  placeholder="₹"
                  value={customAmt}
                  onChange={(e) => setCustomAmt(e.target.value)}
                />
              </div>
            </div>

            {/* Payment Methods */}
            <div className="pay-methods glass">
              <h3>Choose Payment Method</h3>
              <div className="method-tabs">
                <button
                  className={`method-tab ${method === 'upi' ? 'active' : ''}`}
                  onClick={() => setMethod('upi')}
                >📱 UPI</button>
                <button
                  className={`method-tab ${method === 'card' ? 'active' : ''}`}
                  onClick={() => setMethod('card')}
                >💳 Card</button>
                <button
                  className={`method-tab ${method === 'cod' ? 'active' : ''}`}
                  onClick={() => setMethod('cod')}
                >💵 Cash</button>
              </div>

              {/* UPI */}
              {method === 'upi' && (
                <div>
                  <div className="upi-apps">
                    {upiApps.map((app) => (
                      <div
                        key={app.name}
                        className={`upi-app ${selectedUpi === app.name ? 'selected' : ''}`}
                        onClick={() => setSelectedUpi(app.name)}
                      >
                        <span>{app.emoji}</span>{app.name}
                      </div>
                    ))}
                  </div>
                  <div className="form-group mt-sm">
                    <label>UPI ID</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="yourname@upi"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* Card */}
              {method === 'card' && (
                <div>
                  <div className="card-visual glass">
                    <div className="card-chip">💳</div>
                    <div className="card-num">{cardNum || '•••• •••• •••• ••••'}</div>
                    <div className="card-row">
                      <span>{cardName.toUpperCase() || 'YOUR NAME'}</span>
                      <span>{cardExp || 'MM/YY'}</span>
                    </div>
                  </div>
                  <div className="form-group mt-sm">
                    <label>Card Number</label>
                    <input
                      type="text"
                      className="form-input"
                      maxLength={19}
                      placeholder="1234 5678 9012 3456"
                      value={cardNum}
                      onChange={handleCardNumChange}
                    />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Expiry</label>
                      <input
                        type="text"
                        className="form-input"
                        maxLength={5}
                        placeholder="MM/YY"
                        value={cardExp}
                        onChange={handleCardExpChange}
                      />
                    </div>
                    <div className="form-group">
                      <label>CVV</label>
                      <input
                        type="password"
                        className="form-input"
                        maxLength={3}
                        placeholder="•••"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Name on Card</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Full Name"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* COD */}
              {method === 'cod' && (
                <div className="cod-box">
                  <div className="cod-icon">🏠</div>
                  <h4>Cash on Delivery</h4>
                  <p>Keep exact change ready. Our delivery partner will collect payment at your doorstep.</p>
                  <div className="cod-note">Note: COD available for orders up to ₹500</div>
                </div>
              )}

              <button className="btn-primary btn-block mt-sm" onClick={processPayment}>
                Pay Now 🔒
              </button>
              <p className="secure-note">🔒 256-bit SSL encrypted. Your data is safe.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Processing Modal */}
      <Modal id="payModal" visible={showProcessing} onClose={() => {}}>
        <div className="processing-anim">
          <div className="spin-ring"></div>
        </div>
        <h2>Processing Payment…</h2>
        <p>Please wait, do not close this window.</p>
      </Modal>

      {/* Payment Success Modal */}
      <Modal id="paySuccessModal" visible={showSuccess} onClose={() => setShowSuccess(false)}>
        <div className="success-anim pay-success">✅</div>
        <h2>Payment Successful!</h2>
        <p>{txnInfo.amount} paid via {txnInfo.method}</p>
        <div className="order-id-box">Ref: {txnInfo.ref}</div>
        <div className="modal-btns">
          <button className="btn-primary" onClick={() => { setShowSuccess(false); navigate('/bills'); }}>
            View Bills
          </button>
          <button className="btn-outline" onClick={() => setShowSuccess(false)}>Close</button>
        </div>
      </Modal>
    </>
  );
}
