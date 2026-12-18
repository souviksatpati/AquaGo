// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Authentication Service (OAuth2 + Constant-Time Admin Auth)
// ═══════════════════════════════════════════════════════════════════

import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/index.js';
import { prisma } from '../repositories/prisma/client.js';
import { userRepo, settingsRepo } from '../repositories/index.js';
import { validateStrongPassword } from '../utils/password.js';
import { revokeAllSessionsForUser } from './sessionService.js';
import { emailProvider } from './emailProvider.js';
import type { User, CustomerUser, DealerUser, PartnerUser, AdminUser } from '../types/index.js';

// Hash ADMIN_PASSWORD in memory at startup with bcrypt for constant-time verification
const startupAdminPasswordHashPromise: Promise<string> | null = config.adminPassword
  ? bcrypt.hash(config.adminPassword, 10)
  : null;

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export class AuthService {
  private getOAuth2Client() {
    if (!config.googleClientId || !config.googleClientSecret) {
      throw new Error('Google OAuth is not configured on the server.');
    }
    return new OAuth2Client(
      config.googleClientId,
      config.googleClientSecret,
      `${config.backendUrl}/auth/google/callback`
    );
  }

  generateToken(user: User): string {
    return jwt.sign(
      { userId: user.id, role: user.role },
      config.jwtSecret,
      { expiresIn: config.accessTokenExpiresIn as any }
    );
  }

  getGoogleAuthUrl(role: 'customer' | 'partner', state: string): string {
    const client = this.getOAuth2Client();
    return client.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
      state,
      prompt: 'select_account',
    });
  }

  async exchangeGoogleCodeAndAuthenticate(
    code: string,
    role: 'customer' | 'partner'
  ): Promise<{ user: CustomerUser | PartnerUser; token: string; needsProfile: boolean }> {
    const client = this.getOAuth2Client();
    const { tokens } = await client.getToken(code);
    if (!tokens.id_token) {
      throw new Error('Google did not return an ID token.');
    }

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: config.googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email || !payload.sub) {
      throw new Error('Invalid Google user profile.');
    }

    return this.handleGoogleUser({
      googleId: payload.sub,
      email: payload.email.toLowerCase().trim(),
      name: payload.name || payload.email.split('@')[0],
      photoUrl: payload.picture,
      role,
    });
  }

  async handleGoogleUser(data: {
    googleId: string;
    email: string;
    name: string;
    photoUrl?: string;
    role: 'customer' | 'partner';
  }): Promise<{ user: CustomerUser | PartnerUser; token: string; needsProfile: boolean }> {
    const emailLower = data.email.toLowerCase().trim();

    // Find by googleId first, then email
    let existing = await userRepo.findByGoogleId(data.googleId);
    if (!existing) {
      existing = await userRepo.findByEmail(emailLower);
    }

    if (existing) {
      const existingRole =
        String(existing.role).toLowerCase() === 'delivery_partner'
          ? 'partner'
          : String(existing.role).toLowerCase();

      // Prevent same Google account registering as multiple roles
      if (existingRole !== data.role) {
        const roleLabel =
          existingRole === 'admin'
            ? 'Admin'
            : existingRole === 'partner'
              ? 'Delivery Partner'
              : 'Customer';
        throw new Error(
          `This Google account is already registered as a ${roleLabel}. Please sign in on the ${roleLabel} portal.`
        );
      }

      if ((existing as any).isBlocked) {
        throw new Error('Your account has been suspended. Please contact support.');
      }

      const now = new Date().toISOString();
      const updated = await userRepo.update(existing.id, {
        googleId: existing.googleId || data.googleId,
        photoUrl: data.photoUrl || existing.photoUrl,
        lastLoginAt: now,
      });

      const finalUser = (updated || existing) as CustomerUser | PartnerUser;
      const token = this.generateToken(finalUser);
      const needsProfile =
        data.role === 'partner' &&
        (!finalUser.phone || !(finalUser as PartnerUser).homeAddress);

      return { user: finalUser, token, needsProfile };
    }

    // First-time Google sign-up
    const now = new Date().toISOString();
    if (data.role === 'partner') {
      const newPartner: PartnerUser = {
        id: `PART-${Date.now().toString(36).toUpperCase()}`,
        email: emailLower,
        passwordHash: '',
        name: data.name.trim(),
        phone: '',
        googleId: data.googleId,
        photoUrl: data.photoUrl,
        role: 'partner',
        status: 'pending',
        address: '',
        homeAddress: '',
        isActive: true,
        isOnline: false,
        rating: 5.0,
        totalDeliveries: 0,
        cashInHandPaise: 0,
        appliedAt: now,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };
      const created = (await userRepo.create(newPartner)) as PartnerUser;
      const token = this.generateToken(created);
      return { user: created, token, needsProfile: true };
    }

    const newCustomer: CustomerUser = {
      id: `CUST-${Date.now().toString(36).toUpperCase()}`,
      email: emailLower,
      passwordHash: '',
      name: data.name.trim(),
      phone: '',
      googleId: data.googleId,
      photoUrl: data.photoUrl,
      role: 'customer',
      address: '',
      city: 'Bankura',
      pincode: '722150',
      emptyJarsOwed: 0,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };
    const created = (await userRepo.create(newCustomer)) as CustomerUser;
    const token = this.generateToken(created);
    return { user: created, token, needsProfile: false };
  }

  // ─── CUSTOMER AUTH ───
  async registerCustomer(data: {
    email: string;
    password?: string;
    name: string;
    phone: string;
    address?: string;
    city?: string;
    pincode?: string;
  }): Promise<{ user: CustomerUser; token: string }> {
    const cleanEmail = data.email.toLowerCase().trim();
    const cleanPhone = data.phone.trim();

    const existing = await userRepo.findByEmail(cleanEmail);
    if (existing) {
      const err: any = new Error('This email address is already registered.');
      err.statusCode = 409;
      err.fieldErrors = { email: 'This email address is already registered.' };
      throw err;
    }

    if (cleanPhone) {
      const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
      if (existingPhone) {
        const err: any = new Error('This mobile number is already registered.');
        err.statusCode = 409;
        err.fieldErrors = { phone: 'This mobile number is already registered.' };
        throw err;
      }
    }

    if (data.password) {
      const check = validateStrongPassword(data.password);
      if (!check.valid) {
        const err: any = new Error(check.message);
        err.fieldErrors = { password: check.message };
        throw err;
      }
    }

    const passwordHash = data.password ? await bcrypt.hash(data.password, 10) : '';
    const now = new Date().toISOString();

    const newCustomer: CustomerUser = {
      id: `CUST-${Date.now().toString(36).toUpperCase()}`,
      email: data.email.toLowerCase().trim(),
      passwordHash,
      name: data.name.trim(),
      phone: data.phone.trim(),
      role: 'customer',
      address: data.address || '',
      city: data.city || 'Bankura',
      pincode: data.pincode || '722150',
      emptyJarsOwed: 0,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    const created = (await userRepo.create(newCustomer)) as CustomerUser;
    const token = this.generateToken(created);
    return { user: created, token };
  }

  async loginCustomer(emailOrPhone: string, password: string): Promise<{ user: CustomerUser; token: string }> {
    const user = await userRepo.findByEmail(emailOrPhone);
    const roleLower = user ? String(user.role).toLowerCase() : '';

    if (!user || roleLower !== 'customer') {
      throw new Error('Invalid credentials');
    }

    if ((user as any).isBlocked) {
      throw new Error('Account blocked. Contact AquaGo support.');
    }

    if (!user.passwordHash) {
      throw new Error('This account uses Google Sign-In. Please click "Continue with Google".');
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      throw new Error('Invalid credentials');
    }

    const now = new Date().toISOString();
    await userRepo.update(user.id, { lastLoginAt: now });
    const token = this.generateToken(user);
    return { user: user as CustomerUser, token };
  }

  // ─── PARTNER AUTH ───
  async registerPartner(data: {
    email: string;
    password: string;
    name: string;
    phone: string;
    address?: string;
    homeAddress?: string;
    homeLat?: number;
    homeLng?: number;
  }): Promise<{ user: PartnerUser; token: string }> {
    const cleanEmail = data.email.toLowerCase().trim();
    const cleanPhone = data.phone.trim();
    const cleanAddress = (data.homeAddress || data.address || '').trim();

    if (cleanAddress.length < 10) {
      const err: any = new Error('Please enter your complete home address (at least 10 characters).');
      err.fieldErrors = { homeAddress: 'Please enter your complete home address (at least 10 characters).' };
      throw err;
    }

    const existing = await userRepo.findByEmail(cleanEmail);
    if (existing) {
      const err: any = new Error('This email address is already registered.');
      err.statusCode = 409;
      err.fieldErrors = { email: 'This email address is already registered.' };
      throw err;
    }

    const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
    if (existingPhone) {
      const err: any = new Error('This mobile number is already registered.');
      err.statusCode = 409;
      err.fieldErrors = { phone: 'This mobile number is already registered.' };
      throw err;
    }

    const check = validateStrongPassword(data.password);
    if (!check.valid) {
      const err: any = new Error(check.message);
      err.fieldErrors = { password: check.message };
      throw err;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const now = new Date().toISOString();

    const newPartner: PartnerUser = {
      id: `PART-${Date.now().toString(36).toUpperCase()}`,
      email: cleanEmail,
      passwordHash,
      name: data.name.trim(),
      phone: cleanPhone,
      role: 'partner',
      status: 'pending',
      address: cleanAddress,
      homeAddress: cleanAddress,
      homeLat: typeof data.homeLat === 'number' ? data.homeLat : undefined,
      homeLng: typeof data.homeLng === 'number' ? data.homeLng : undefined,
      isActive: false,
      isOnline: false,
      rating: 5.0,
      totalDeliveries: 0,
      cashInHandPaise: 0,
      appliedAt: now,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    const created = (await userRepo.create(newPartner)) as PartnerUser;
    const token = this.generateToken(created);
    return { user: created, token };
  }

  async loginPartner(emailOrPhone: string, password: string): Promise<{ user: PartnerUser; token: string }> {
    const trimmed = emailOrPhone.trim();
    let user = await userRepo.findByEmail(trimmed);
    if (!user) {
      const byPhone = await prisma.user.findFirst({
        where: { phone: trimmed, role: 'DELIVERY_PARTNER' },
        select: { id: true },
      });
      if (byPhone) {
        user = await userRepo.findById(byPhone.id);
      }
    }
    const roleLower = user
      ? String(user.role).toLowerCase() === 'delivery_partner'
        ? 'partner'
        : String(user.role).toLowerCase()
      : '';

    if (!user || roleLower !== 'partner') {
      throw new Error('Invalid credentials');
    }

    if (user.isBlocked) {
      throw new Error('Your delivery partner account has been blocked. Please contact the owner.');
    }

    if (!user.passwordHash) {
      throw new Error('This account uses Google Sign-In. Please click "Continue with Google".');
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      throw new Error('Invalid credentials');
    }

    const now = new Date().toISOString();
    await userRepo.update(user.id, { lastLoginAt: now });
    const token = this.generateToken(user);
    return { user: user as PartnerUser, token };
  }

  // ─── DEALER AUTH ───
  async registerDealer(data: {
    email: string;
    password: string;
    businessName: string;
    contactName: string;
    mobile: string;
    businessAddress: string;
    gstin?: string;
  }): Promise<{ user: DealerUser; token: string }> {
    const cleanEmail = data.email.toLowerCase().trim();
    const cleanPhone = data.mobile.trim();
    const cleanAddress = data.businessAddress.trim();

    if (cleanAddress.length < 10) {
      const err: any = new Error('Please enter your complete business address (at least 10 characters).');
      err.fieldErrors = { businessAddress: 'Please enter your complete business address (at least 10 characters).' };
      throw err;
    }

    const existing = await userRepo.findByEmail(cleanEmail);
    if (existing) {
      const err: any = new Error('This email address is already registered.');
      err.statusCode = 409;
      err.fieldErrors = { email: 'This email address is already registered.' };
      throw err;
    }

    const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
    if (existingPhone) {
      const err: any = new Error('This mobile number is already registered.');
      err.statusCode = 409;
      err.fieldErrors = { phone: 'This mobile number is already registered.' };
      throw err;
    }

    const check = validateStrongPassword(data.password);
    if (!check.valid) {
      const err: any = new Error(check.message);
      err.fieldErrors = { password: check.message };
      throw err;
    }

    const settings = await settingsRepo.getSettings();
    const initialStatus = settings.autoApproveDealers ? 'APPROVED' : 'PENDING';
    const passwordHash = await bcrypt.hash(data.password, 10);
    const now = new Date().toISOString();

    const newDealer: DealerUser = {
      id: `DEAL-${Date.now().toString(36).toUpperCase()}`,
      email: data.email.toLowerCase().trim(),
      passwordHash,
      name: data.contactName.trim(),
      phone: data.mobile.trim(),
      role: 'dealer',
      businessName: data.businessName.trim(),
      contactName: data.contactName.trim(),
      mobile: data.mobile.trim(),
      businessAddress: data.businessAddress.trim(),
      gstin: data.gstin?.trim() || undefined,
      status: initialStatus,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    const created = (await userRepo.create(newDealer)) as DealerUser;
    const token = this.generateToken(created);
    return { user: created, token };
  }

  async loginDealer(emailOrPhone: string, password: string): Promise<{ user: DealerUser; token: string }> {
    const user = await userRepo.findByEmail(emailOrPhone);
    const roleLower = user ? String(user.role).toLowerCase() : '';

    if (!user || roleLower !== 'dealer') {
      throw new Error('Invalid credentials');
    }

    if ((user as any).isBlocked) {
      throw new Error('Account blocked. Contact AquaGo support.');
    }

    if (!user.passwordHash) {
      throw new Error('Password login is not enabled for this account.');
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      throw new Error('Invalid credentials');
    }

    const now = new Date().toISOString();
    await userRepo.update(user.id, { lastLoginAt: now });
    const token = this.generateToken(user);
    return { user: user as DealerUser, token };
  }

  // ─── ADMIN AUTH (Database-first so Neon edits work, with .env bootstrap fallback) ───
  async loginAdmin(adminIdInput: string, password: string): Promise<{ user: AdminUser; token: string }> {
    const trimmedInput = adminIdInput.trim();
    const now = new Date().toISOString();

    // 1. Check existing ADMIN account stored in Neon database first
    let dbUser = await userRepo.findByEmail(trimmedInput.toLowerCase());
    if (dbUser && dbUser.role === 'admin') {
      if (!dbUser.passwordHash) {
        throw new Error('Invalid credentials');
      }
      const dbPasswordMatches = await bcrypt.compare(password, dbUser.passwordHash);
      if (!dbPasswordMatches) {
        throw new Error('Invalid credentials');
      }
      await userRepo.update(dbUser.id, { lastLoginAt: now });
      const token = this.generateToken(dbUser);
      return { user: dbUser as AdminUser, token };
    }

    // If an ADMIN row already exists in the DB under a different email, reject mismatched email
    const anyExistingAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    if (anyExistingAdmin) {
      throw new Error('Invalid credentials');
    }

    // 2. First-boot fallback when no ADMIN row exists in the database yet
    const expectedId = config.adminId;
    if (!expectedId || !startupAdminPasswordHashPromise) {
      throw new Error('Invalid credentials');
    }
    const idMatches = constantTimeEquals(trimmedInput, expectedId);
    const startupHash = await startupAdminPasswordHashPromise;
    const envPasswordMatches = await bcrypt.compare(password, startupHash);
    if (!idMatches || !envPasswordMatches) {
      throw new Error('Invalid credentials');
    }

    const phoneInUse = await prisma.user.findUnique({ where: { phone: '+91 98765 00001' } });
    dbUser = await userRepo.create({
      id: `ADMIN-${Date.now().toString(36).toUpperCase()}`,
      email: expectedId.toLowerCase(),
      passwordHash: startupHash,
      name: 'AquaGo Owner',
      phone: phoneInUse ? `+91 98765 ${String(Date.now()).slice(-5)}` : '+91 98765 00001',
      role: 'admin',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    } as AdminUser);

    const token = this.generateToken(dbUser);
    return { user: dbUser as AdminUser, token };
  }

  // ─── PASSWORD CHANGE & RESET ───
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<boolean> {
    const user = await userRepo.findById(userId);
    if (!user || !user.passwordHash) {
      throw new Error('User not found.');
    }

    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) {
      throw new Error('Incorrect current password.');
    }

    const check = validateStrongPassword(newPassword);
    if (!check.valid) {
      throw new Error(check.message);
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await userRepo.update(userId, { passwordHash: newHash });
    await revokeAllSessionsForUser(userId);
    return true;
  }

  async requestPasswordReset(emailOrPhone: string): Promise<{ sent: boolean; devToken?: string }> {
    const user = await userRepo.findByEmail(emailOrPhone);
    // Enumeration-safe: return generic result even if user does not exist or has no email
    if (!user || !user.email) {
      return { sent: true };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const resetLink = `${config.frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    await emailProvider.sendEmail({
      to: user.email,
      subject: 'AquaGo Password Reset Request',
      text: `You requested a password reset for your AquaGo account.\n\nUse this link within 30 minutes:\n${resetLink}\n\nIf you did not request this, please ignore this email.`,
    });

    return {
      sent: true,
      ...(config.isProduction ? {} : { devToken: rawToken }),
    };
  }

  async resetPasswordWithToken(rawToken: string, newPassword: string): Promise<boolean> {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new Error('Invalid or expired password reset token.');
    }

    const check = validateStrongPassword(newPassword);
    if (!check.valid) {
      throw new Error(check.message);
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new Error('Invalid or expired password reset token.');
    }

    const newHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: newHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await revokeAllSessionsForUser(record.userId);
    return true;
  }
}

export const authService = new AuthService();
