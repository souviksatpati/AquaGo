import type { Request, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { authService } from '../services/authService.js';
import {
  createSession,
  normalizeRoleSlug,
  REFRESH_COOKIE_NAMES,
  revokeAllSessionsForUser,
  revokeSessionByRawToken,
  rotateRefreshToken,
  type SessionRoleSlug,
} from '../services/sessionService.js';
import { userRepo } from '../repositories/index.js';
import { config } from '../config/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

const OAUTH_STATE_COOKIE = 'aquago_oauth_state';

// Per-account failed login lockout tracker (5 failures -> 15-minute lockout)
const failedLoginTracker = new Map<string, { count: number; lockedUntil: number }>();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function checkAccountLockout(key: string): void {
  const rec = failedLoginTracker.get(key);
  if (!rec) return;
  if (rec.lockedUntil > Date.now()) {
    throw new Error('Too many failed login attempts for this account. Please try again in 15 minutes.');
  }
  if (rec.lockedUntil !== 0 && rec.lockedUntil <= Date.now()) {
    failedLoginTracker.delete(key);
  }
}

function recordFailedLogin(key: string): void {
  const prev = failedLoginTracker.get(key);
  const count = (prev?.count || 0) + 1;
  const lockedUntil = count >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
  failedLoginTracker.set(key, { count, lockedUntil });
}

function clearFailedLogin(key: string): void {
  failedLoginTracker.delete(key);
}

// Per-account forgot-password rate limiter (max 3 per 15 min per account)
const forgotPasswordAccountTracker = new Map<string, { count: number; resetAt: number }>();
function isForgotPasswordRateLimited(identifier: string): boolean {
  const key = identifier.trim().toLowerCase();
  const now = Date.now();
  const rec = forgotPasswordAccountTracker.get(key);
  if (!rec || rec.resetAt <= now) {
    forgotPasswordAccountTracker.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  rec.count += 1;
  return rec.count > 3;
}

function setRoleSessionCookies(
  res: Response,
  roleSlug: SessionRoleSlug,
  accessToken: string,
  refreshToken: string,
  refreshMaxAgeMs?: number
) {
  const cookieSecure = config.isProduction || config.cookieSameSite === 'none';
  res.cookie(`aquago_token_${roleSlug}`, accessToken, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: config.cookieSameSite,
    maxAge: 15 * 60 * 1000,
    path: '/',
  });

  res.cookie(REFRESH_COOKIE_NAMES[roleSlug], refreshToken, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: config.cookieSameSite,
    ...(refreshMaxAgeMs !== undefined ? { maxAge: refreshMaxAgeMs } : {}),
    path: '/',
  });
}

function clearRoleCookies(res: Response, roleSlug: SessionRoleSlug) {
  res.clearCookie(`aquago_token_${roleSlug}`, { path: '/' });
  res.clearCookie(REFRESH_COOKIE_NAMES[roleSlug], { path: '/' });
}

function sendRegistrationError(res: Response, err: any, fallbackMessage: string) {
  if (err instanceof z.ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = String(issue.path[0] || 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    res.status(400).json({
      error: err.issues[0]?.message || 'Please check your registration details.',
      fieldErrors,
    });
    return;
  }
  res.status(err?.statusCode || 400).json({
    error: err?.message || fallbackMessage,
    ...(err?.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
  });
}

let lastNominatimCallAt = 0;

export class AuthController {
  // ─── GOOGLE OAUTH 2.0 AUTHORIZATION CODE FLOW (Customer & Partner only) ───
  async startGoogleOAuth(req: Request, res: Response): Promise<void> {
    try {
      const roleRaw = String(req.query.role || 'customer').toLowerCase();
      if (roleRaw !== 'customer' && roleRaw !== 'partner') {
        res.status(400).json({ error: 'Google login is only supported for Customer and Delivery Partner.' });
        return;
      }

      const role = roleRaw as 'customer' | 'partner';
      const state = crypto.randomBytes(24).toString('hex');

      res.cookie(
        OAUTH_STATE_COOKIE,
        JSON.stringify({ state, role }),
        {
          httpOnly: true,
          signed: true,
          secure: config.isProduction || config.cookieSameSite === 'none',
          sameSite: config.cookieSameSite,
          maxAge: 10 * 60 * 1000,
          path: '/',
        }
      );

      const url = authService.getGoogleAuthUrl(role, state);
      res.redirect(url);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to initiate Google login' });
    }
  }

  async handleGoogleOAuthCallback(req: Request, res: Response): Promise<void> {
    let role: 'customer' | 'partner' = 'customer';
    try {
      const { code, state, error } = req.query;
      const cookieRaw = req.signedCookies?.[OAUTH_STATE_COOKIE];
      res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });

      if (!cookieRaw) {
        throw new Error('Missing or expired OAuth state cookie. Please try again.');
      }

      const parsed = JSON.parse(cookieRaw) as { state: string; role: 'customer' | 'partner' };
      role = parsed.role === 'partner' ? 'partner' : 'customer';

      if (error) {
        throw new Error('Google sign-in was cancelled or denied.');
      }

      if (!state || typeof state !== 'string' || !parsed.state) {
        throw new Error('Invalid OAuth state parameter.');
      }

      const a = Buffer.from(state);
      const b = Buffer.from(parsed.state);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        throw new Error('OAuth state mismatch (CSRF check failed).');
      }

      if (!code || typeof code !== 'string') {
        throw new Error('Missing authorization code from Google.');
      }

      const result = await authService.exchangeGoogleCodeAndAuthenticate(code, role);
      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: role,
        userAgent: req.get('user-agent'),
        keepMeSignedIn: true,
      });
      setRoleSessionCookies(res, role, result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);

      const redirectUrl =
        `${config.frontendUrl}/auth/google/success` +
        `?role=${encodeURIComponent(role)}` +
        `&token=${encodeURIComponent(result.token)}` +
        `&needsProfile=${result.needsProfile ? '1' : '0'}`;

      res.redirect(redirectUrl);
    } catch (err: any) {
      const msg = err?.message || 'Google authentication failed';
      res.redirect(`${config.frontendUrl}/login/${role}?oauthError=${encodeURIComponent(msg)}`);
    }
  }

  // ─── CUSTOMER ───
  async registerCustomer(req: Request, res: Response): Promise<void> {
    try {
      const schema = z.object({
        email: z.string().trim().email('Please enter a valid email address.'),
        password: z.string().min(8, 'Password must be at least 8 characters.'),
        name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
        phone: z
          .string()
          .trim()
          .refine(
            (v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15,
            'Please enter a valid 10-digit mobile number.'
          ),
        address: z.string().optional(),
        city: z.string().optional(),
        pincode: z.string().optional(),
        keepMeSignedIn: z.boolean().optional(),
      });
      const data = schema.parse(req.body);
      const result = await authService.registerCustomer(data);
      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'customer',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: data.keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'customer', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.status(201).json({ message: 'Customer registered successfully', ...result });
    } catch (err: any) {
      sendRegistrationError(res, err, 'Registration failed');
    }
  }

  async loginCustomer(req: Request, res: Response): Promise<void> {
    const schema = z.object({
      email: z.string().min(3),
      password: z.string().min(1),
      keepMeSignedIn: z.boolean().optional(),
    });
    let lockKey = '';
    try {
      const { email, password, keepMeSignedIn } = schema.parse(req.body);
      lockKey = `customer:${email.trim().toLowerCase()}`;
      checkAccountLockout(lockKey);

      const result = await authService.loginCustomer(email, password);
      clearFailedLogin(lockKey);

      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'customer',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'customer', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.json({ message: 'Customer login successful', ...result });
    } catch (err: any) {
      if (lockKey && !String(err.message).includes('Too many failed')) {
        recordFailedLogin(lockKey);
      }
      const status = String(err.message).includes('Too many failed') ? 429 : 401;
      res.status(status).json({ error: err.message || 'Invalid credentials' });
    }
  }

  // ─── DEALER (WHOLESALE) ───
  async registerDealer(req: Request, res: Response): Promise<void> {
    try {
      const schema = z.object({
        email: z.string().trim().email('Please enter a valid email address.'),
        password: z.string().min(8, 'Password must be at least 8 characters.'),
        businessName: z.string().trim().min(2, 'Business name must be at least 2 characters.'),
        contactName: z.string().trim().min(2, 'Contact name must be at least 2 characters.'),
        mobile: z
          .string()
          .trim()
          .refine(
            (v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15,
            'Please enter a valid 10-digit mobile number.'
          ),
        businessAddress: z.string().trim().min(10, 'Please enter your complete business address (at least 10 characters).'),
        gstin: z.string().optional(),
        keepMeSignedIn: z.boolean().optional(),
      });
      const data = schema.parse(req.body);
      const result = await authService.registerDealer(data);
      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'dealer',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: data.keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'dealer', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.status(201).json({
        message:
          result.user.status === 'APPROVED'
            ? 'Dealer account approved and active.'
            : 'Dealer registration submitted. Waiting for owner approval.',
        status: result.user.status.toLowerCase(),
        ...result,
      });
    } catch (err: any) {
      sendRegistrationError(res, err, 'Dealer registration failed');
    }
  }

  async loginDealer(req: Request, res: Response): Promise<void> {
    const schema = z.object({
      email: z.string().min(3),
      password: z.string().min(1),
      keepMeSignedIn: z.boolean().optional(),
    });
    let lockKey = '';
    try {
      const { email, password, keepMeSignedIn } = schema.parse(req.body);
      lockKey = `dealer:${email.trim().toLowerCase()}`;
      checkAccountLockout(lockKey);

      const result = await authService.loginDealer(email, password);
      clearFailedLogin(lockKey);

      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'dealer',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'dealer', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.json({ message: 'Dealer login successful', ...result });
    } catch (err: any) {
      if (lockKey && !String(err.message).includes('Too many failed')) {
        recordFailedLogin(lockKey);
      }
      const status = String(err.message).includes('Too many failed') ? 429 : 401;
      res.status(status).json({ error: err.message || 'Invalid credentials' });
    }
  }

  // ─── DELIVERY PARTNER ───
  async registerPartner(req: Request, res: Response): Promise<void> {
    try {
      const schema = z.object({
        email: z.string().trim().email('Please enter a valid email address.'),
        password: z.string().min(8, 'Password must be at least 8 characters.'),
        name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
        phone: z
          .string()
          .trim()
          .refine(
            (v) => v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15,
            'Please enter a valid 10-digit mobile number.'
          ),
        address: z.string().optional(),
        homeAddress: z.string().optional(),
        homeLat: z.number().optional(),
        homeLng: z.number().optional(),
        keepMeSignedIn: z.boolean().optional(),
      });
      const data = schema.parse(req.body);
      const result = await authService.registerPartner(data);
      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'partner',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: data.keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'partner', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.status(201).json({
        message: 'Partner registration submitted. Waiting for owner approval.',
        status: 'pending',
        ...result,
      });
    } catch (err: any) {
      sendRegistrationError(res, err, 'Partner registration failed');
    }
  }

  async reverseGeocode(req: Request, res: Response): Promise<void> {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Invalid coordinates.' });
      return;
    }

    const now = Date.now();
    if (now - lastNominatimCallAt < 1000) {
      res.status(429).json({ error: 'Rate limit exceeded. Please try again in a moment.' });
      return;
    }
    lastNominatimCallAt = now;

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
      const upstream = await fetch(url, {
        headers: {
          'User-Agent': 'AquaGo/1.0 (https://aquaflo.vercel.app)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Reverse geocoding unavailable.' });
        return;
      }

      const data = (await upstream.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };

      const parts = [
        data.address?.house_number,
        data.address?.road || data.address?.neighbourhood || data.address?.suburb,
        data.address?.village || data.address?.town || data.address?.city || data.address?.state_district,
        data.address?.state,
        data.address?.postcode,
      ].filter(Boolean);

      const address = (data.display_name || parts.join(', ')).trim();
      if (!address) {
        res.status(404).json({ error: 'Could not determine address for this location.' });
        return;
      }

      res.json({ address, displayName: data.display_name });
    } catch {
      res.status(504).json({ error: 'Reverse geocoding timed out.' });
    }
  }

  async loginPartner(req: Request, res: Response): Promise<void> {
    const schema = z.object({
      email: z.string().min(3),
      password: z.string().min(1),
      keepMeSignedIn: z.boolean().optional(),
    });
    let lockKey = '';
    try {
      const { email, password, keepMeSignedIn } = schema.parse(req.body);
      lockKey = `partner:${email.trim().toLowerCase()}`;
      checkAccountLockout(lockKey);

      const result = await authService.loginPartner(email, password);
      clearFailedLogin(lockKey);

      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'partner',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'partner', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.json({ message: 'Partner login successful', ...result });
    } catch (err: any) {
      if (lockKey && !String(err.message).includes('Too many failed')) {
        recordFailedLogin(lockKey);
      }
      const status = String(err.message).includes('Too many failed') ? 429 : 401;
      res.status(status).json({ error: err.message || 'Invalid credentials' });
    }
  }

  // ─── ADMIN (Owner, no Google login, generic error on failure) ───
  async loginAdmin(req: Request, res: Response): Promise<void> {
    try {
      const schema = z.object({
        id: z.string().min(1).optional(),
        email: z.string().min(1).optional(),
        password: z.string().min(1),
        keepMeSignedIn: z.boolean().optional(),
      });
      const parsed = schema.parse(req.body);
      const adminId = parsed.id || parsed.email || '';
      if (!adminId) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      const result = await authService.loginAdmin(adminId, parsed.password);
      const sessionInfo = await createSession({
        userId: result.user.id,
        roleSlug: 'admin',
        userAgent: req.get('user-agent'),
        keepMeSignedIn: parsed.keepMeSignedIn ?? true,
      });
      setRoleSessionCookies(res, 'admin', result.token, sessionInfo.rawToken, sessionInfo.maxAgeMs);
      res.json({ message: 'Admin login successful', ...result });
    } catch {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  }

  // ─── REFRESH, LOGOUT & LOGOUT-ALL ───
  async refreshSession(req: Request, res: Response): Promise<void> {
    try {
      // CSRF protection: require custom header for refresh calls
      const customHeader = req.get('x-requested-with') || req.get('x-aquago-refresh');
      if (!customHeader) {
        res.status(403).json({ error: 'Missing required X-Requested-With header for token refresh.' });
        return;
      }

      const roleSlug = normalizeRoleSlug(String(req.params.role || ''));
      const cookieName = REFRESH_COOKIE_NAMES[roleSlug];
      const rawToken = req.cookies?.[cookieName];

      if (!rawToken) {
        res.status(401).json({ error: 'No refresh session cookie found.' });
        return;
      }

      const rotated = await rotateRefreshToken({
        rawToken,
        roleSlug,
        userAgent: req.get('user-agent'),
      });

      if (!rotated.ok) {
        clearRoleCookies(res, roleSlug);
        res.status(401).json({ error: 'Session expired or revoked. Please sign in again.', code: rotated.reason });
        return;
      }

      const user = await userRepo.findById(rotated.userId);
      if (!user || (user as any).isBlocked) {
        clearRoleCookies(res, roleSlug);
        res.status(401).json({ error: 'Account unavailable.' });
        return;
      }

      const newAccessToken = authService.generateToken(user);
      setRoleSessionCookies(res, roleSlug, newAccessToken, rotated.rawToken, rotated.maxAgeMs);

      const { passwordHash, ...safeUser } = user as any;
      res.json({ token: newAccessToken, user: safeUser });
    } catch (err: any) {
      res.status(401).json({ error: err.message || 'Refresh failed' });
    }
  }

  async logoutRole(req: Request, res: Response): Promise<void> {
    const roleSlug = normalizeRoleSlug(String(req.params.role || 'customer'));
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAMES[roleSlug]];
    await revokeSessionByRawToken(rawToken);
    clearRoleCookies(res, roleSlug);
    res.json({ message: `Logged out of ${roleSlug} session` });
  }

  async logoutAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthenticated' });
      return;
    }
    const revokedCount = await revokeAllSessionsForUser(req.user.id);
    clearRoleCookies(res, 'customer');
    clearRoleCookies(res, 'dealer');
    clearRoleCookies(res, 'partner');
    clearRoleCookies(res, 'admin');
    res.json({ message: 'All sessions revoked', revokedCount });
  }

  async logout(req: Request, res: Response): Promise<void> {
    for (const slug of ['customer', 'dealer', 'partner', 'admin'] as SessionRoleSlug[]) {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAMES[slug]];
      if (rawToken) {
        await revokeSessionByRawToken(rawToken);
      }
      clearRoleCookies(res, slug);
    }
    res.json({ message: 'Logged out successfully' });
  }

  // ─── PASSWORD CHANGE & RESET ───
  async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthenticated' });
        return;
      }
      const schema = z.object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8),
      });
      const { currentPassword, newPassword } = schema.parse(req.body);
      await authService.changePassword(req.user.id, currentPassword, newPassword);
      res.json({ message: 'Password updated and other sessions revoked.' });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update password' });
    }
  }

  async forgotPassword(req: Request, res: Response): Promise<void> {
    const genericMsg = 'If an account matches that email or mobile, password reset instructions have been sent.';
    try {
      const schema = z.object({
        identifier: z.string().min(3).optional(),
        email: z.string().min(3).optional(),
      });
      const parsed = schema.parse(req.body);
      const id = parsed.identifier || parsed.email || '';
      if (!id) {
        res.status(400).json({ error: 'Please provide your email or mobile number.' });
        return;
      }

      if (isForgotPasswordRateLimited(id)) {
        res.json({ message: genericMsg });
        return;
      }

      const result = await authService.requestPasswordReset(id);
      res.json({
        message: genericMsg,
        ...(result.devToken ? { devResetToken: result.devToken } : {}),
      });
    } catch {
      res.json({ message: genericMsg });
    }
  }

  async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const schema = z.object({
        token: z.string().min(10),
        newPassword: z.string().min(8),
      });
      const { token, newPassword } = schema.parse(req.body);
      await authService.resetPasswordWithToken(token, newPassword);
      res.json({ message: 'Password reset successful. Please sign in with your new password.' });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Password reset failed' });
    }
  }

  // ─── ME & ACTIVE COOKIE HINT ───
  async getActiveSessionRoles(req: Request, res: Response): Promise<void> {
    const roles: SessionRoleSlug[] = [];
    for (const slug of ['customer', 'dealer', 'partner', 'admin'] as SessionRoleSlug[]) {
      if (req.cookies?.[REFRESH_COOKIE_NAMES[slug]]) {
        roles.push(slug);
      }
    }
    res.json({ roles });
  }

  async getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthenticated' });
      return;
    }
    const { passwordHash, ...safeUser } = req.user as any;
    res.json({ user: safeUser });
  }
}

export const authController = new AuthController();
