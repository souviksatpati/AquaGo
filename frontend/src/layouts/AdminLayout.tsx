// ═══════════════════════════════════════════
//  AquaGo – Owner / Admin Portal Layout
// ═══════════════════════════════════════════

import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Warehouse,
  Tag,
  Truck,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Droplets,
  BadgePercent,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { apiAdmin } from '../services/api';
import { APP_CONFIG } from '../config';
import { Button } from '../components/ui';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    apiAdmin
      .getPartners('pending')
      .then((res) => {
        if (mounted && Array.isArray(res.partners)) {
          setPendingCount(res.partners.length);
        }
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logout();
    navigate('/');
  };

  // Navigation: Operations Overview, Orders, Inventory & Stocks, Products & Pricing, Price for Dealer, Dealers, Partner Fleet, Payments & Bills, Site Settings
  const navItems = [
    { to: '/admin', label: 'Operations Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/orders', label: 'Orders', icon: Package },
    { to: '/admin/stock', label: 'Inventory & Stocks', icon: Warehouse },
    { to: '/admin/products', label: 'Products & Pricing', icon: Tag },
    { to: '/admin/dealer-prices', label: 'Price for Dealer', icon: BadgePercent },
    { to: '/admin/dealers', label: 'Dealers', icon: Building2 },
    {
      to: '/admin/partners',
      label: 'Partner Fleet',
      icon: Truck,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { to: '/admin/bills', label: 'Payments & Bills', icon: CreditCard },
    { to: '/admin/settings', label: 'Site Settings', icon: Settings },
  ];

  return (
    <div className="dashboard-shell admin-shell portal-clean-shell">
      {/* ─── DESKTOP SIDEBAR / MOBILE DRAWER ─── */}
      <aside className={`dashboard-sidebar admin-sidebar glass ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <Link to="/admin" className="nav-logo" onClick={() => setSidebarOpen(false)}>
            <span className="logo-drop">
              <Droplets size={22} className="text-sky-500" />
            </span>
            <span>
              {APP_CONFIG.appName} <small className="admin-tag">OWNER</small>
            </span>
          </Link>
          <Button
            variant="icon"
            size="sm"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close Sidebar"
          >
            <X size={20} />
          </Button>
        </div>

        <div className="sidebar-user-card admin-badge-card">
          <div className="user-avatar-circle admin-avatar">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'O'}
          </div>
          <div className="user-info-text">
            <strong>{user?.name || 'Owner'}</strong>
            <span>Administrator</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Admin Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="link-icon">
                  <Icon size={18} />
                </span>
                <span className="link-text">{item.label}</span>
                {item.badge && <span className="sidebar-badge">{item.badge}</span>}
              </NavLink>
            );
          })}

          <Button variant="ghost" className="sidebar-link logout-btn" onClick={handleLogout} fullWidth>
            <span className="link-icon">
              <LogOut size={18} />
            </span>
            <span className="link-text">Logout</span>
          </Button>
        </nav>
      </aside>

      {/* ─── OVERLAY FOR MOBILE DRAWER ─── */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ─── MAIN WORKSPACE (No bottom nav) ─── */}
      <div className="dashboard-main-area">
        <header className="dashboard-topbar glass">
          <div className="topbar-left">
            <Button
              variant="icon"
              size="sm"
              className="topbar-toggle-btn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle Navigation Menu"
            >
              <Menu size={22} />
            </Button>
            <h1 className="topbar-title">AquaGo Owner Portal</h1>
          </div>

          <div className="topbar-right">
            <Button
              variant="icon"
              size="sm"
              className="theme-toggle"
              onClick={toggleTheme}
              title="Toggle Theme"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
            <div className="topbar-user-badge">
              <span className="user-chip-name">{user?.name || 'Owner'}</span>
            </div>
          </div>
        </header>

        <main className="dashboard-content-container portal-no-bottom-nav">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
