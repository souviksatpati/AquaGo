import { useNavigate } from 'react-router-dom';

export default function Footer() {
  const navigate = useNavigate();

  const handleNav = (path: string) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="nav-logo" style={{ marginBottom: '1rem' }}>💧 AquaGo</div>
            <p>Premium water delivery for homes and offices across Sarenga.</p>
            <div className="social-links">
              <a href="#">📘</a><a href="#">🐦</a><a href="#">📸</a>
            </div>
          </div>
          <div>
            <h4>Quick Links</h4>
            <ul>
              <li><a href="#" onClick={(e) => { e.preventDefault(); handleNav('/order'); }}>Order Water</a></li>
              <li><a href="#" onClick={(e) => { e.preventDefault(); handleNav('/track'); }}>Track Delivery</a></li>
              <li><a href="#" onClick={(e) => { e.preventDefault(); handleNav('/plans'); }}>Subscription Plans</a></li>
              <li><a href="#" onClick={(e) => { e.preventDefault(); handleNav('/bills'); }}>Pending Bills</a></li>
            </ul>
          </div>
          <div>
            <h4>Support</h4>
            <ul>
              <li><a href="#">FAQs</a></li>
              <li><a href="#">Privacy Policy</a></li>
              <li><a href="#">Terms of Service</a></li>
              <li><a href="#">Refund Policy</a></li>
            </ul>
          </div>
          <div>
            <h4>Contact Us</h4>
            <ul className="contact-list">
              <li>📞 +91 1234567890</li>
              <li>📍 Sarenga, Bankura – 722150</li>
              <li>🕒 Mon–Sat: 7AM – 9PM</li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2026 AquaGo. Made with 💙 in Sarenga, Bankura, India.</p>
        </div>
      </div>
    </footer>
  );
}
