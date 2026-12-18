import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authController } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

// Strict rate limit for Admin login: 5 failed attempts -> 15-minute lockout
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: { error: 'Too many failed admin login attempts. Account locked for 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many password reset requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

export const authRouter = Router();

// Google OAuth 2.0 Authorization Code Flow (Customer & Delivery Partner only)
authRouter.get('/google', (req, res) => authController.startGoogleOAuth(req, res));
authRouter.get('/google/callback', (req, res) => authController.handleGoogleOAuthCallback(req, res));

// Customer
authRouter.post('/customer/register', authLimiter, (req, res) => authController.registerCustomer(req, res));
authRouter.post('/customer/login', authLimiter, (req, res) => authController.loginCustomer(req, res));

// Dealer (Wholesale)
authRouter.post('/dealer/register', authLimiter, (req, res) => authController.registerDealer(req, res));
authRouter.post('/dealer/login', authLimiter, (req, res) => authController.loginDealer(req, res));

// Delivery Partner
authRouter.post('/partner/register', authLimiter, (req, res) => authController.registerPartner(req, res));
authRouter.post('/partner/login', authLimiter, (req, res) => authController.loginPartner(req, res));

// Reverse Geocoding (Nominatim proxy with User-Agent & 1 req/s throttle)
authRouter.get('/reverse-geocode', (req, res) => authController.reverseGeocode(req, res));

// Admin (Owner)
authRouter.post('/admin/login', adminLoginLimiter, (req, res) => authController.loginAdmin(req, res));

// Refresh & Role Logout
authRouter.post('/:role/refresh', (req, res) => authController.refreshSession(req, res));
authRouter.post('/:role/logout', (req, res) => authController.logoutRole(req, res));
authRouter.post('/logout-all', authenticate, (req, res) => authController.logoutAll(req, res));

// Password Reset & Change
authRouter.post('/forgot-password', forgotPasswordLimiter, (req, res) => authController.forgotPassword(req, res));
authRouter.post('/reset-password', authLimiter, (req, res) => authController.resetPassword(req, res));
authRouter.post('/change-password', authenticate, (req, res) => authController.changePassword(req, res));

// Session & Profile
authRouter.get('/sessions', (req, res) => authController.getActiveSessionRoles(req, res));
authRouter.get('/me', authenticate, (req, res) => authController.getMe(req, res));
authRouter.post('/logout', (req, res) => authController.logout(req, res));
