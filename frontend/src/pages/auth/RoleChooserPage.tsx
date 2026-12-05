import { Link } from 'react-router-dom';
import { ShoppingBag, Building2, Truck, ShieldCheck, ArrowRight } from 'lucide-react';
import WaterAuthShell from '../../components/auth/WaterAuthShell';

const ROLES = [
  {
    to: '/login/customer',
    title: 'Customer',
    desc: 'Order RO-purified water jars & track deliveries.',
    icon: ShoppingBag,
    accent: 'customer',
  },
  {
    to: '/login/dealer',
    title: 'Dealer',
    desc: 'Wholesale bulk water orders at approved dealer rates.',
    icon: Building2,
    accent: 'dealer',
  },
  {
    to: '/login/partner',
    title: 'Delivery Partner',
    desc: 'Accept route assignments & navigate to customers.',
    icon: Truck,
    accent: 'partner',
  },
  {
    to: '/login/admin',
    title: 'Admin (Owner)',
    desc: 'Manage inventory, dealers, fleet & daily reports.',
    icon: ShieldCheck,
    accent: 'admin',
  },
] as const;

export default function RoleChooserPage() {
  return (
    <WaterAuthShell
      roleTheme="customer"
      title="Choose your portal"
      subtitle="Select how you want to sign in to AquaGo."
      backTo="/"
      backLabel="Home"
    >
      <div className="role-chooser-grid">
        {ROLES.map((role) => {
          const Icon = role.icon;
          return (
            <Link key={role.to} to={role.to} className={`role-chooser-card accent-${role.accent}`}>
              <div className="role-card-icon">
                <Icon size={22} />
              </div>
              <div className="role-card-body">
                <strong>{role.title}</strong>
                <span>{role.desc}</span>
              </div>
              <ArrowRight size={18} className="role-card-arrow" />
            </Link>
          );
        })}
      </div>
    </WaterAuthShell>
  );
}
