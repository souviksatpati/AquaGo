import { useState } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { Building2, Receipt, User, LogOut, Menu, X, Sun, Moon, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { APP_CONFIG } from '../config';
import { Button } from '../components/ui';

export default function DealerLayout() {
  const { dealer, logoutDealer } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logoutDealer();
    navigate('/login/dealer');
  };

  // ONLY 4 Navigation Items: Dealer Order, My Bills, My Profile, Logout
  const navItems = [
    { to: '/dealer', label: 'Dealer Order', icon: ShoppingBag, end: true },
    { to: '/dealer/bills', label: 'My Bills', icon: Receipt, end: false },
    { to: '/dealer/profile', label: 'My Profile', icon: User, end: false },
  ];

  return (
    <div className="dashboard-shell dealer-shell portal-clean-shell">
      {/* Desktop Sidebar / Mobile Drawer */}
      <aside className={`dashboard-sidebar glass ${drawerOpen ? 'open' : ''}`} aria-label="Dealer Navigation">
        <div className="sidebar-header">
          <Link to="/dealer" className="nav-logo" onClick={() => setDrawerOpen(false)}>
            <span className="logo-drop">
              <Building2 size={22} className="text-sky-500" />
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
            {dealer?.businessName ? dealer.businessName.charAt(0).toUpperCase() : 'D'}
          </div>
          <div className="user-info-text">
            <strong>{dealer?.businessName || dealer?.name || 'Dealer'}</strong>
            <span>{dealer?.contactName || dealer?.email}</span>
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

          <Button variant="ghost" className="sidebar-link logout-btn" onClick={handleLogout} fullWidth>
            <span className="link-icon">
              <LogOut size={18} />
            </span>
            <span className="link-text">Logout</span>
          </Button>
        </nav>
      </aside>

      {drawerOpen && (
        <div className="sidebar-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      )}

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
            <Link to="/dealer" className="topbar-brand-compact">
              <span className="topbar-brand-drop">💧</span>
              <span className="topbar-title">{APP_CONFIG.appName} Dealer</span>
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
              <span className="user-chip-name">{dealer?.businessName || dealer?.name}</span>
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
