import type { SubscriptionPlan } from '../types';

interface PlanCardProps {
  plan: SubscriptionPlan;
  onSubscribe: (planName: string, price: number) => void;
}

export default function PlanCard({ plan, onSubscribe }: PlanCardProps) {
  return (
    <div className={`plan-card glass ${plan.isPopular ? 'popular' : ''}`}>
      <div className={`plan-tag ${plan.isPopular ? 'pop' : ''}`}>{plan.tag}</div>
      <div className="plan-price">
        ₹{plan.price.toLocaleString()}<span>{plan.period}</span>
      </div>
      <p className="plan-desc">{plan.description}</p>
      <ul className="plan-features">
        {plan.features.map((f, i) => (
          <li key={i}>{f.included ? '✓' : '✗'} {f.text}</li>
        ))}
      </ul>
      <button
        className={`${plan.buttonVariant === 'primary' ? 'btn-primary' : 'btn-outline'} btn-block`}
        onClick={() => onSubscribe(plan.name, plan.price)}
      >
        Subscribe Now
      </button>
    </div>
  );
}
