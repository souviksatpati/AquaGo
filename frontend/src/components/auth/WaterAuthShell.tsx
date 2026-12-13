import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Sun, Moon, ArrowLeft } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { Button } from '../ui';
import OceanWaves from '../OceanWaves';

export type AuthRoleTheme = 'customer' | 'dealer' | 'partner' | 'admin';

interface WaterAuthShellProps {
  roleTheme?: AuthRoleTheme;
  badge?: string;
  title: string;
  subtitle: string;
  backTo?: string;
  backLabel?: string;
  children: ReactNode;
}

export default function WaterAuthShell({
  roleTheme = 'customer',
  badge,
  title,
  subtitle,
  backTo = '/',
  backLabel = 'Home',
  children,
}: WaterAuthShellProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className={`water-auth-page role-accent-${roleTheme}`}>
      {/* Animated water ripples & ocean waves */}
      <div className="water-auth-bg" aria-hidden="true">
        <div className="water-ripple ripple-1" />
        <div className="water-ripple ripple-2" />
        <OceanWaves variant="auth" />
      </div>

      {/* Top utility bar */}
      <header className="water-auth-topbar">
        <Link to={backTo} className="water-back-link">
          <ArrowLeft size={18} />
          <span>{backLabel}</span>
        </Link>

        <Button
          variant="icon"
          size="sm"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
      </header>

      {/* Main centered glass card */}
      <main className="water-auth-container">
        <section className="water-auth-card">
          <div className="water-auth-brand">
            <div className="water-droplet-logo">
              <Droplets size={26} />
            </div>
            <div>
              <div className="water-brand-name">AquaGo</div>
              {badge && <span className="water-role-pill">{badge}</span>}
            </div>
          </div>

          <div className="water-auth-heading">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>

          {children}
        </section>
      </main>
    </div>
  );
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: '', color: '#94a3b8' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak (min 8 chars)', color: '#ef4444' };
  if (score === 2) return { score: 2, label: 'Fair', color: '#f59e0b' };
  if (score === 3) return { score: 3, label: 'Good', color: '#0284c7' };
  return { score: 4, label: 'Strong', color: '#10b981' };
}
