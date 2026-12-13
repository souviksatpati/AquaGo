// ═══════════════════════════════════════════
//  AquaGo – Root Routing & Application Shell
// ═══════════════════════════════════════════

import { lazy, Suspense, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PublicLayout from './layouts/PublicLayout';
import PortalLayout from './layouts/PortalLayout';
import AdminLayout from './layouts/AdminLayout';
import LoadingScreen from './components/LoadingScreen';
import Notification from './components/Notification';
import { useNotification } from './hooks/useNotification';
import type { NotificationType } from './types';
import './styles/base.css';
import './App.css';
import './styles/prompt2.css';

// ─── LAZY LOADED ROUTE CHUNKS ───
// Public & Landing
const LandingPage = lazy(() => import('./pages/landing/LandingPage'));

// Multi-Role Auth Pages
const RoleChooserPage = lazy(() => import('./pages/auth/RoleChooserPage'));
const CustomerLoginPage = lazy(() => import('./pages/auth/CustomerLoginPage'));
const DealerLoginPage = lazy(() => import('./pages/auth/DealerLoginPage'));
const PartnerLoginPage = lazy(() => import('./pages/auth/PartnerLoginPage'));
const AdminLoginPage = lazy(() => import('./pages/auth/AdminLoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const GoogleOAuthCallbackPage = lazy(() => import('./pages/auth/GoogleOAuthCallbackPage'));

// Customer Portal Pages
const PortalDashboard = lazy(() => import('./pages/portal/PortalDashboard'));
const PortalBillsPage = lazy(() => import('./pages/portal/PortalBillsPage'));
const PortalProfilePage = lazy(() => import('./pages/portal/PortalProfilePage'));

// Dealer Portal Pages
const DealerLayout = lazy(() => import('./layouts/DealerLayout'));
const DealerDashboard = lazy(() => import('./pages/dealer/DealerDashboard'));
const DealerBillsPage = lazy(() => import('./pages/dealer/DealerBillsPage'));
const DealerProfilePage = lazy(() => import('./pages/dealer/DealerProfilePage'));

// Delivery Partner Portal Pages
const PartnerLayout = lazy(() => import('./layouts/PartnerLayout'));
const PartnerDashboard = lazy(() => import('./pages/partner/PartnerDashboard'));
const PartnerProfilePage = lazy(() => import('./pages/partner/PartnerProfilePage'));

// Admin Operations Portal Pages
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminStockPage = lazy(() => import('./pages/admin/AdminStockPage'));
const AdminPartnersPage = lazy(() => import('./pages/admin/AdminPartnersPage'));
const AdminBillsPage = lazy(() => import('./pages/admin/AdminBillsPage'));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage'));
const AdminDealerPricesPage = lazy(() => import('./pages/admin/AdminDealerPricesPage'));
const AdminDealersPage = lazy(() => import('./pages/admin/AdminDealersPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));

// Fallback spinner for lazy route transitions
function RouteSuspenseFallback() {
  return (
    <div className="portal-loading-state" style={{ minHeight: '60vh' }}>
      <div className="spin-ring"></div>
      <p>Loading AquaGo…</p>
    </div>
  );
}

export default function App() {
  const { notification, showNotification } = useNotification();

  const handleNotify = useCallback(
    (msg: string, type: NotificationType = 'success') => {
      showNotification(msg, type);
    },
    [showNotification]
  );

  return (
    <AuthProvider>
      <BrowserRouter>
        <LoadingScreen />
        <Notification
          message={notification.message}
          type={notification.type}
          visible={notification.visible}
        />

        <Suspense fallback={<RouteSuspenseFallback />}>
          <Routes>
            {/* ─── PUBLIC WEBSITE (Route "/") ─── */}
            <Route path="/" element={<PublicLayout />}>
              <Route index element={<LandingPage onNotify={handleNotify} />} />
            </Route>

            {/* ─── STRICT MULTI-ROLE AUTHENTICATION ROUTES ─── */}
            <Route path="/login" element={<RoleChooserPage />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />

            <Route path="/login/customer" element={<CustomerLoginPage onNotify={handleNotify} defaultMode="login" />} />
            <Route path="/register/customer" element={<CustomerLoginPage onNotify={handleNotify} defaultMode="register" />} />

            <Route path="/login/dealer" element={<DealerLoginPage onNotify={handleNotify} defaultMode="login" />} />
            <Route path="/register/dealer" element={<DealerLoginPage onNotify={handleNotify} defaultMode="register" />} />

            <Route path="/login/partner" element={<PartnerLoginPage onNotify={handleNotify} defaultMode="login" />} />
            <Route path="/register/partner" element={<PartnerLoginPage onNotify={handleNotify} defaultMode="register" />} />

            <Route path="/login/admin" element={<AdminLoginPage onNotify={handleNotify} />} />
            <Route path="/admin/login" element={<AdminLoginPage onNotify={handleNotify} />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/auth/google/success" element={<GoogleOAuthCallbackPage />} />

            {/* ─── CUSTOMER PORTAL (Route "/portal", protected role: customer) ─── */}
            <Route
              path="/portal"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <PortalLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PortalDashboard onNotify={handleNotify} />} />
              <Route path="bills" element={<PortalBillsPage onNotify={handleNotify} />} />
              <Route path="profile" element={<PortalProfilePage onNotify={handleNotify} />} />
            </Route>

            {/* ─── DEALER PORTAL (Route "/dealer", protected role: dealer) ─── */}
            <Route
              path="/dealer"
              element={
                <ProtectedRoute allowedRoles={['dealer']}>
                  <DealerLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DealerDashboard onNotify={handleNotify} />} />
              <Route path="bills" element={<DealerBillsPage onNotify={handleNotify} />} />
              <Route path="profile" element={<DealerProfilePage onNotify={handleNotify} />} />
            </Route>

            {/* ─── DELIVERY PARTNER PORTAL (Route "/partner", protected role: partner) ─── */}
            <Route
              path="/partner"
              element={
                <ProtectedRoute allowedRoles={['partner']}>
                  <PartnerLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PartnerDashboard onNotify={handleNotify} />} />
              <Route path="profile" element={<PartnerProfilePage onNotify={handleNotify} />} />
            </Route>

            {/* ─── ADMIN PORTAL (Route "/admin", protected role: admin) ─── */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboard onNotify={handleNotify} />} />
              <Route path="orders" element={<AdminOrdersPage onNotify={handleNotify} />} />
              <Route path="stock" element={<AdminStockPage onNotify={handleNotify} />} />
              <Route path="products" element={<AdminProductsPage onNotify={handleNotify} />} />
              <Route path="dealer-prices" element={<AdminDealerPricesPage onNotify={handleNotify} />} />
              <Route path="dealers" element={<AdminDealersPage onNotify={handleNotify} />} />
              <Route path="partners" element={<AdminPartnersPage onNotify={handleNotify} />} />
              <Route path="bills" element={<AdminBillsPage onNotify={handleNotify} />} />
              <Route path="settings" element={<AdminSettingsPage onNotify={handleNotify} />} />
            </Route>

            {/* ─── LEGACY COMPATIBILITY REDIRECTS ─── */}
            <Route path="/order" element={<Navigate to="/portal" replace />} />
            <Route path="/bills" element={<Navigate to="/portal/bills" replace />} />

            {/* ─── CATCH ALL 404 ─── */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
