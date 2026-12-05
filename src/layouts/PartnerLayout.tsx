// ═══════════════════════════════════════════
//  AquaGo – Delivery Partner Portal Shell (3 Items Only)
// ═══════════════════════════════════════════

import { useState } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { Package, User, LogOut, Menu, X, Sun, Moon, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { APP_CONFIG } from '../config';

export default function PartnerLayout() {
  const { logoutPartner } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setMenuOpen(false);
    await logoutPartner();
    navigate('/login/partner');
  };

  return (
    <div className="partner-app-shell">
      {/* ─── SIMPLE TOP HEADER: Order Details, Profile, Logout ─── */}
      <header className="partner-topbar glass">
        <div className="partner-brand">
          <button
            type="button"
            className="partner-menu-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link to="/partner" className="nav-logo" onClick={() => setMenuOpen(false)}>
            <span className="logo-drop">
              <Truck size={20} className="text-sky-500" />
            </span>
            <span>
              {APP_CONFIG.appName} <small className="partner-tag">PARTNER</small>
            </span>
          </Link>
        </div>

        {/* Desktop Nav Links: ONLY Order Details, Profile, Logout */}
        <nav className="partner-desktop-nav" aria-label="Partner Navigation">
          <NavLink
            to="/partner"
            end
            className={({ isActive }) => `partner-nav-link ${isActive ? 'active' : ''}`}
          >
            <Package size={16} />
            <span>Order Details</span>
          </NavLink>
          <NavLink
            to="/partner/profile"
            className={({ isActive }) => `partner-nav-link ${isActive ? 'active' : ''}`}
          >
            <User size={16} />
            <span>Profile</span>
          </NavLink>
          <button
            type="button"
            className="partner-nav-link logout"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </nav>

        <div className="partner-top-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            title="Toggle Theme"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Drawer */}
      {menuOpen && (
        <div className="partner-mobile-drawer glass" aria-label="Mobile Partner Menu">
          <NavLink
            to="/partner"
            end
            className={({ isActive }) => `partner-mobile-link ${isActive ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <Package size={18} />
            <span>Order Details</span>
          </NavLink>
          <NavLink
            to="/partner/profile"
            className={({ isActive }) => `partner-mobile-link ${isActive ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <User size={18} />
            <span>Profile</span>
          </NavLink>
          <button
            type="button"
            className="partner-mobile-link logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      )}

      {/* ─── MAIN CONTENT VIEWPORT ─── */}
      <main className="partner-main-content partner-no-bottom-nav">
        <Outlet />
      </main>
    </div>
  );
}
