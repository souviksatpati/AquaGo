// ═══════════════════════════════════════════
//  AquaGo – Multi-Role Protected Route Guard
// ═══════════════════════════════════════════

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';
import PartnerPendingScreen from '../pages/partner/PartnerPendingScreen';
import type { JSX } from 'react';

interface ProtectedRouteProps {
  children: JSX.Element;
  allowedRoles?: UserRole[];
  requireCompleteProfile?: boolean;
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const { customer, dealer, partner, admin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="splash-restore-screen" role="status" aria-live="polite">
        <div className="splash-card">
          <div className="spin-ring" />
          <p>Restoring your AquaGo session…</p>
        </div>
      </div>
    );
  }

  // ─── ADMIN ROUTE GUARD ───
  if (allowedRoles?.includes('admin')) {
    if (!admin) {
      return <Navigate to="/login/admin" state={{ from: location }} replace />;
    }
    return children;
  }

  // ─── DEALER ROUTE GUARD ───
  if (allowedRoles?.includes('dealer')) {
    if (!dealer) {
      return (
        <Navigate
          to={`/login/dealer?redirect=${encodeURIComponent(location.pathname)}`}
          replace
        />
      );
    }
    return children;
  }

  // ─── PARTNER ROUTE GUARD ───
  if (allowedRoles?.includes('partner')) {
    if (!partner) {
      return <Navigate to="/login/partner" state={{ from: location }} replace />;
    }
    if (partner.status !== 'approved') {
      return <PartnerPendingScreen />;
    }
    return children;
  }

  // ─── CUSTOMER ROUTE GUARD ───
  if (allowedRoles?.includes('customer')) {
    if (!customer) {
      return (
        <Navigate
          to={`/login/customer?redirect=${encodeURIComponent(location.pathname)}`}
          replace
        />
      );
    }
    return children;
  }

  if (!customer && !dealer && !partner && !admin) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
