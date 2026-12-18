// ═══════════════════════════════════════════
//  AquaGo – Multi-Role Authentication Context
// ═══════════════════════════════════════════

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { User, CustomerUser, DealerUser, PartnerUser, AdminUser } from '../types';
import {
  apiAuth,
  getSession,
  saveSession,
  clearSession,
  refreshRoleSession,
  type AuthRoleKey,
  type SessionData,
} from '../services/api';

interface AuthContextValue {
  // Active role sessions
  customer: CustomerUser | null;
  customerToken: string | null;
  dealer: DealerUser | null;
  dealerToken: string | null;
  partner: PartnerUser | null;
  partnerToken: string | null;
  admin: AdminUser | null;
  adminToken: string | null;

  // Active user helper
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Role-specific auth actions
  loginCustomer: (email: string, password?: string, keepMeSignedIn?: boolean) => Promise<CustomerUser>;
  registerCustomer: (data: any) => Promise<CustomerUser>;
  logoutCustomer: () => Promise<void>;

  loginDealer: (email: string, password?: string, keepMeSignedIn?: boolean) => Promise<DealerUser>;
  registerDealer: (data: any) => Promise<DealerUser>;
  logoutDealer: () => Promise<void>;

  loginPartner: (email: string, password?: string, keepMeSignedIn?: boolean) => Promise<PartnerUser>;
  registerPartner: (data: any) => Promise<PartnerUser>;
  logoutPartner: () => Promise<void>;

  loginAdmin: (email: string, password?: string, keepMeSignedIn?: boolean) => Promise<AdminUser>;
  logoutAdmin: () => Promise<void>;

  // Legacy signatures preserved for existing public/portal hooks
  login: (email: string, password?: string) => Promise<User>;
  register: (data: any) => Promise<User>;
  adminLogin: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<CustomerUser>) => Promise<CustomerUser>;
  updatePartnerSession: (updated: PartnerUser) => void;
  refreshSessions: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);

  const [dealer, setDealer] = useState<DealerUser | null>(null);
  const [dealerToken, setDealerToken] = useState<string | null>(null);

  const [partner, setPartner] = useState<PartnerUser | null>(null);
  const [partnerToken, setPartnerToken] = useState<string | null>(null);

  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);

  const syncFromStorage = useCallback(() => {
    const custSession = getSession<CustomerUser>('customer');
    setCustomer(custSession?.user ?? null);
    setCustomerToken(custSession?.token ?? null);

    const dealerSession = getSession<DealerUser>('dealer');
    setDealer(dealerSession?.user ?? null);
    setDealerToken(dealerSession?.token ?? null);

    const partSession = getSession<PartnerUser>('partner');
    setPartner(partSession?.user ?? null);
    setPartnerToken(partSession?.token ?? null);

    const admSession = getSession<AdminUser>('admin');
    setAdmin(admSession?.user ?? null);
    setAdminToken(admSession?.token ?? null);
  }, []);

  // Restore sessions on app load: check storage + silently refresh via httpOnly cookie if needed
  useEffect(() => {
    let mounted = true;
    async function restoreSessions() {
      syncFromStorage();

      let cookieRoles: AuthRoleKey[] = [];
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || '/api/v1'}/auth/sessions`, {
          credentials: 'include',
        });
        if (res.ok) {
          const data = (await res.json()) as { roles?: AuthRoleKey[] };
          cookieRoles = data.roles || [];
        }
      } catch {
        cookieRoles = [];
      }

      const roles: AuthRoleKey[] = ['customer', 'dealer', 'partner', 'admin'];
      await Promise.all(
        roles.map(async (role) => {
          const existing = getSession(role);
          if (!existing?.token && cookieRoles.includes(role)) {
            await refreshRoleSession(role);
          }
        })
      );

      if (mounted) {
        syncFromStorage();
        setIsLoading(false);
      }
    }

    restoreSessions();

    const onSessionUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ role: AuthRoleKey; session: SessionData }>).detail;
      if (!detail) return;
      syncFromStorage();
    };
    window.addEventListener('aquago-session-updated', onSessionUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('aquago-session-updated', onSessionUpdated);
    };
  }, [syncFromStorage]);

  // ─── CUSTOMER ACTIONS ───
  const loginCustomer = async (email: string, password?: string, keepMeSignedIn = true): Promise<CustomerUser> => {
    const res = await apiAuth.loginCustomer(email, password, keepMeSignedIn);
    saveSession('customer', { token: res.token, user: res.user });
    setCustomer(res.user);
    setCustomerToken(res.token);
    return res.user;
  };

  const registerCustomer = async (data: any): Promise<CustomerUser> => {
    const res = await apiAuth.registerCustomer(data);
    saveSession('customer', { token: res.token, user: res.user });
    setCustomer(res.user);
    setCustomerToken(res.token);
    return res.user;
  };

  const logoutCustomer = async (): Promise<void> => {
    try {
      await apiAuth.logout('customer');
    } catch {
      // Ignore network logout errors
    }
    clearSession('customer');
    setCustomer(null);
    setCustomerToken(null);
  };

  // ─── DEALER ACTIONS ───
  const loginDealer = async (email: string, password?: string, keepMeSignedIn = true): Promise<DealerUser> => {
    const res = await apiAuth.loginDealer(email, password, keepMeSignedIn);
    saveSession('dealer', { token: res.token, user: res.user });
    setDealer(res.user);
    setDealerToken(res.token);
    return res.user;
  };

  const registerDealer = async (data: any): Promise<DealerUser> => {
    const res = await apiAuth.registerDealer(data);
    saveSession('dealer', { token: res.token, user: res.user });
    setDealer(res.user);
    setDealerToken(res.token);
    return res.user;
  };

  const logoutDealer = async (): Promise<void> => {
    try {
      await apiAuth.logout('dealer');
    } catch {
      // Ignore network logout errors
    }
    clearSession('dealer');
    setDealer(null);
    setDealerToken(null);
  };

  // ─── PARTNER ACTIONS ───
  const loginPartner = async (email: string, password?: string, keepMeSignedIn = true): Promise<PartnerUser> => {
    const res = await apiAuth.loginPartner(email, password, keepMeSignedIn);
    saveSession('partner', { token: res.token, user: res.user });
    setPartner(res.user);
    setPartnerToken(res.token);
    return res.user;
  };

  const registerPartner = async (data: any): Promise<PartnerUser> => {
    const res = await apiAuth.registerPartner(data);
    saveSession('partner', { token: res.token, user: res.user });
    setPartner(res.user);
    setPartnerToken(res.token);
    return res.user;
  };

  const logoutPartner = async (): Promise<void> => {
    try {
      await apiAuth.logout('partner');
    } catch {
      // Ignore
    }
    clearSession('partner');
    setPartner(null);
    setPartnerToken(null);
  };

  // ─── ADMIN ACTIONS ───
  const loginAdmin = async (email: string, password?: string, keepMeSignedIn = true): Promise<AdminUser> => {
    const res = await apiAuth.loginAdmin(email, password, keepMeSignedIn);
    saveSession('admin', { token: res.token, user: res.user });
    setAdmin(res.user);
    setAdminToken(res.token);
    return res.user;
  };

  const logoutAdmin = async (): Promise<void> => {
    try {
      await apiAuth.logout('admin');
    } catch {
      // Ignore
    }
    clearSession('admin');
    setAdmin(null);
    setAdminToken(null);
  };

  // Legacy proxies
  const login = (email: string, password?: string) => loginCustomer(email, password) as Promise<User>;
  const register = (data: any) => registerCustomer(data) as Promise<User>;
  const adminLogin = (email: string, password: string) => loginAdmin(email, password) as Promise<User>;
  const logout = logoutCustomer;

  const updateProfile = async (data: Partial<CustomerUser>): Promise<CustomerUser> => {
    if (!customer) throw new Error('Customer session not active');
    const updated: CustomerUser = { ...customer, ...data, role: 'customer' };
    saveSession('customer', { token: customerToken!, user: updated });
    setCustomer(updated);
    return updated;
  };

  const updatePartnerSession = useCallback((updated: PartnerUser) => {
    const existing = getSession<PartnerUser>('partner');
    const token = existing?.token || '';
    saveSession('partner', { token, user: updated });
    setPartner(updated);
  }, []);

  const user = customer || dealer || partner || admin;
  const isAuthenticated = Boolean(user);

  return (
    <AuthContext.Provider
      value={{
        customer,
        customerToken,
        dealer,
        dealerToken,
        partner,
        partnerToken,
        admin,
        adminToken,
        user,
        isAuthenticated,
        isLoading,
        loginCustomer,
        registerCustomer,
        logoutCustomer,
        loginDealer,
        registerDealer,
        logoutDealer,
        loginPartner,
        registerPartner,
        logoutPartner,
        loginAdmin,
        logoutAdmin,
        login,
        register,
        adminLogin,
        logout,
        updateProfile,
        updatePartnerSession,
        refreshSessions: syncFromStorage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
