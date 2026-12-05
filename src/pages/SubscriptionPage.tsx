import { useState } from 'react';
import PageHero from '../components/PageHero';
import PlanCard from '../components/PlanCard';
import Modal from '../components/Modal';
import { plans20L, plans10L } from '../data/plans';
import { saveSubscription, addBill } from '../services/storage';
import type { NotificationType } from '../types';

interface SubscriptionPageProps {
  onNotify: (msg: string, type?: NotificationType) => void;
}

export default function SubscriptionPage({ onNotify }: SubscriptionPageProps) {
  const [activeTab, setActiveTab] = useState<'20L' | '10L'>('20L');
  const [showModal, setShowModal] = useState(false);
  const [subInfo, setSubInfo] = useState({ name: '', price: 0, id: '' });

  const handleSubscribe = (planName: string, price: number) => {
    const subId = `SUB-${Date.now()}`;
    saveSubscription({
      id: subId,
      plan: planName,
      price,
      size: 20,
      frequency: 'Monthly',
      startDate: new Date().toISOString(),
      status: 'active',
    });
    addBill({
      id: subId,
      desc: `Subscription: ${planName}`,
      amount: price,
      status: 'pending',
    });
    setSubInfo({ name: planName, price, id: subId });
    setShowModal(true);
    onNotify('Subscription activated! 🎉');
  };

  return (
    <>
      <PageHero title="Subscription Plans 📦" subtitle="Save more with regular deliveries" />

      <section className="section-pad">
        <div className="container">
          {/* Toggle */}
          <div className="plan-toggle">
            <button
              className={`toggle-btn ${activeTab === '20L' ? 'active' : ''}`}
              onClick={() => setActiveTab('20L')}
            >
              20L Jars
            </button>
            <button
              className={`toggle-btn ${activeTab === '10L' ? 'active' : ''}`}
              onClick={() => setActiveTab('10L')}
            >
              10L Jars
            </button>
          </div>

          {/* 20L Plans */}
          {activeTab === '20L' && (
            <div>
              <h3 className="plan-category">Daily Plans</h3>
              <div className="plans-grid">
                {plans20L.daily.map((plan) => (
                  <PlanCard key={plan.name} plan={plan} onSubscribe={handleSubscribe} />
                ))}
              </div>

              <h3 className="plan-category" style={{ marginTop: '3rem' }}>Weekly Plans</h3>
              <div className="plans-grid">
                {plans20L.weekly.map((plan) => (
                  <PlanCard key={plan.name} plan={plan} onSubscribe={handleSubscribe} />
                ))}
              </div>
            </div>
          )}

          {/* 10L Plans */}
          {activeTab === '10L' && (
            <div>
              <h3 className="plan-category">10L Plans</h3>
              <div className="plans-grid">
                {plans10L.map((plan) => (
                  <PlanCard key={plan.name} plan={plan} onSubscribe={handleSubscribe} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Subscribe Modal */}
      <Modal id="subModal" visible={showModal} onClose={() => setShowModal(false)}>
        <div className="success-anim">🎉</div>
        <h2>Subscription Activated!</h2>
        <p>{subInfo.name} – ₹{subInfo.price.toLocaleString()} is now active!</p>
        <div className="order-id-box">Sub ID: {subInfo.id}</div>
        <button className="btn-primary" onClick={() => setShowModal(false)}>Got it!</button>
      </Modal>
    </>
  );
}
