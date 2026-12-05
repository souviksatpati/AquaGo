import crypto from 'crypto';
import { prisma } from '../repositories/prisma/client.js';
import { config } from '../config/index.js';

export type SessionRoleSlug = 'customer' | 'dealer' | 'partner' | 'admin';

export const REFRESH_COOKIE_NAMES: Record<SessionRoleSlug, string> = {
  customer: 'aquago_rt_customer',
  dealer: 'aquago_rt_dealer',
  partner: 'aquago_rt_partner',
  admin: 'aquago_rt_admin',
};

export function normalizeRoleSlug(role: string): SessionRoleSlug {
  const r = role.toLowerCase();
  if (r === 'admin') return 'admin';
  if (r === 'partner' || r === 'delivery_partner') return 'partner';
  if (r === 'dealer') return 'dealer';
  return 'customer';
}

export function roleSlugToPrismaRole(slug: SessionRoleSlug): 'CUSTOMER' | 'DEALER' | 'DELIVERY_PARTNER' | 'ADMIN' {
  switch (slug) {
    case 'admin':
      return 'ADMIN';
    case 'partner':
      return 'DELIVERY_PARTNER';
    case 'dealer':
      return 'DEALER';
    default:
      return 'CUSTOMER';
  }
}

export function getSessionDurationMs(roleSlug: SessionRoleSlug, keepMeSignedIn = true): number {
  if (!keepMeSignedIn) {
    // Session-only (12 hours max in DB, cookie set without maxAge)
    return 12 * 60 * 60 * 1000;
  }
  const days =
    roleSlug === 'admin'
      ? config.sessionDays.admin
      : roleSlug === 'partner'
        ? config.sessionDays.partner
        : roleSlug === 'dealer'
          ? config.sessionDays.dealer
          : config.sessionDays.customer;
  return days * 24 * 60 * 60 * 1000;
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export async function createSession(params: {
  userId: string;
  roleSlug: SessionRoleSlug;
  userAgent?: string;
  keepMeSignedIn?: boolean;
}) {
  const rawToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(rawToken);
  const familyId = crypto.randomUUID();
  const keepMeSignedIn = params.keepMeSignedIn !== false;
  const durationMs = getSessionDurationMs(params.roleSlug, keepMeSignedIn);
  const expiresAt = new Date(Date.now() + durationMs);

  const session = await prisma.session.create({
    data: {
      familyId,
      userId: params.userId,
      role: roleSlugToPrismaRole(params.roleSlug) as any,
      tokenHash,
      userAgent: params.userAgent?.slice(0, 300) || null,
      expiresAt,
    },
  });

  return {
    session,
    rawToken,
    cookieName: REFRESH_COOKIE_NAMES[params.roleSlug],
    maxAgeMs: keepMeSignedIn ? durationMs : undefined,
  };
}

export async function rotateRefreshToken(params: {
  rawToken: string;
  roleSlug: SessionRoleSlug;
  userAgent?: string;
}) {
  const tokenHash = hashRefreshToken(params.rawToken);
  const existing = await prisma.session.findUnique({
    where: { tokenHash },
  });

  if (!existing) {
    return { ok: false as const, reason: 'INVALID_TOKEN' as const };
  }

  const expectedRole = roleSlugToPrismaRole(params.roleSlug);
  if (String(existing.role) !== expectedRole) {
    return { ok: false as const, reason: 'ROLE_MISMATCH' as const };
  }

  // Reuse detection: if an already-revoked token is presented again, revoke the whole family
  if (existing.revokedAt) {
    await prisma.session.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: false as const, reason: 'TOKEN_REUSE_DETECTED' as const };
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    await prisma.session.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    return { ok: false as const, reason: 'EXPIRED_TOKEN' as const };
  }

  const newRawToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRawToken);
  const durationMs = getSessionDurationMs(params.roleSlug, true);
  const newExpiresAt = new Date(Date.now() + durationMs);

  const now = new Date();
  const [, newSession] = await prisma.$transaction([
    prisma.session.update({
      where: { id: existing.id },
      data: { revokedAt: now, lastUsedAt: now },
    }),
    prisma.session.create({
      data: {
        familyId: existing.familyId,
        userId: existing.userId,
        role: existing.role,
        tokenHash: newTokenHash,
        userAgent: params.userAgent?.slice(0, 300) || existing.userAgent,
        lastUsedAt: now,
        expiresAt: newExpiresAt,
      },
    }),
  ]);

  return {
    ok: true as const,
    session: newSession,
    rawToken: newRawToken,
    cookieName: REFRESH_COOKIE_NAMES[params.roleSlug],
    maxAgeMs: durationMs,
    userId: existing.userId,
    roleSlug: params.roleSlug,
  };
}

export async function revokeSessionByRawToken(rawToken?: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.session.findUnique({ where: { tokenHash } });
  if (!existing) return;
  await prisma.session.updateMany({
    where: { familyId: existing.familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessionsForUser(userId: string, exceptFamilyId?: string): Promise<number> {
  const res = await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptFamilyId ? { familyId: { not: exceptFamilyId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
  return res.count;
}
