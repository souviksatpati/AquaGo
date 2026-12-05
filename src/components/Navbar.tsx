import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../hooks/useTheme';

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNav = (path: string) => {
    setMenuOpen(false);
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const links = [
    { path: '/', label: 'Home' },
    { path: '/order', label: 'Order' },
    { path: '/track', label: 'Track' },
    { path: '/plans', label: 'Plans' },
    { path: '/payment', label: 'Payment' },
    { path: '/bills', label: 'Bills' },
    { path: '/qr-order', label: 'QR Order' },
  ];

  return (
    <nav id="navbar" className={scrolled ? 'scrolled' : ''}>
      <div className="nav-inner">
        <a href="#" className="nav-logo" onClick={(e) => { e.preventDefault(); handleNav('/'); }}>
          <span className="logo-drop">💧</span>
          <span>AquaGo</span>
        </a>
        <div className={`nav-links ${menuOpen ? 'open' : ''}`} id="navLinks">
          {links.map((link) => (
            <a
              key={link.path}
              href="#"
              className={location.pathname === link.path ? 'active' : ''}
              onClick={(e) => { e.preventDefault(); handleNav(link.path); }}
            >
              {link.label}
            </a>
          ))}
        </div>
        <div className="nav-actions">
          <button className="theme-toggle" onClick={toggleTheme} title="Toggle theme">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button className="btn-primary nav-cta" onClick={() => handleNav('/order')}>
            Order Now
          </button>
          <button
            className={`hamburger ${menuOpen ? 'open' : ''}`}
            id="hamburger"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
    </nav>
  );
}
