// ═══════════════════════════════════════════
//  AquaGo – Customer Portal Layout (4 Items Only)
// ═══════════════════════════════════════════

import { useState } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { ShoppingBag, Receipt, User, LogOut, Menu, X, Sun, Moon, Droplets } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { APP_CONFIG } from '../config';
import { Button } from '../components/ui';

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate('/');
  };

  // ONLY 4 Navigation Items: Customer Order, My Bills, My Profile, Logout
  const navItems = [
    { to: '/portal', label: 'Customer Order', icon: ShoppingBag, end: true },
    { to: '/portal/bills', label: 'My Bills', icon: Receipt, end: false },
    { to: '/portal/profile', label: 'My Profile', icon: User, end: false },
  ];

  return (
    <div className="dashboard-shell customer-shell portal-clean-shell">
      {/* ─── DESKTOP SIDEBAR / MOBILE DRAWER ─── */}
      <aside className={`dashboard-sidebar glass ${drawerOpen ? 'open' : ''}`} aria-label="Customer Navigation">
        <div className="sidebar-header">
          <Link to="/" className="nav-logo" onClick={() => setDrawerOpen(false)}>
            <span className="logo-drop">
              <Droplets size={22} className="text-sky-500" />
            </span>
            <span>{APP_CONFIG.appName}</span>
          </Link>
          <Button
            variant="icon"
            size="sm"
            className="sidebar-close-btn"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close Menu"
          >
            <X size={20} />
          </Button>
        </div>

        <div className="sidebar-user-card">
          <div className="user-avatar-circle">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'C'}
          </div>
          <div className="user-info-text">
            <strong>{user?.name || 'Customer'}</strong>
            <span>{user?.phone || user?.email}</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <span className="link-icon">
                  <Icon size={18} />
                </span>
                <span className="link-text">{item.label}</span>
              </NavLink>
            );
          })}

          <Button
            variant="ghost"
            className="sidebar-link logout-btn"
            onClick={handleLogout}
            fullWidth
          >
            <span className="link-icon">
              <LogOut size={18} />
            </span>
            <span className="link-text">Logout</span>
          </Button>
        </nav>
      </aside>

      {/* ─── DRAWER BACKDROP ON PHONES ─── */}
      {drawerOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ─── MAIN WORKSPACE ─── */}
      <div className="dashboard-main-area">
        <header className="dashboard-topbar glass">
          <div className="topbar-left">
            <Button
              variant="icon"
              size="sm"
              className="topbar-toggle-btn"
              onClick={() => setDrawerOpen(!drawerOpen)}
              aria-label="Open Navigation Menu"
            >
              <Menu size={22} />
            </Button>
            <Link to="/portal" className="topbar-brand-compact">
              <span className="topbar-brand-drop">💧</span>
              <span className="topbar-title">{APP_CONFIG.appName}</span>
            </Link>
          </div>

          <div className="topbar-right">
            <Button
              variant="icon"
              size="sm"
              className="theme-toggle"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
            <div className="topbar-user-badge">
              <span className="user-chip-name">{user?.name}</span>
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
