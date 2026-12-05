import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { userRepo } from '../repositories/index.js';
import type { User, UserRole, PartnerUser } from '../types/index.js';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  let token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : undefined;

  if (!token && req.cookies) {
    if (req.baseUrl.includes('/admin') || req.path.includes('/admin')) {
      token = req.cookies.aquago_token_admin;
    } else if (req.baseUrl.includes('/partner') || req.path.includes('/partner')) {
      token = req.cookies.aquago_token_partner;
    } else if (req.baseUrl.includes('/dealer') || req.path.includes('/dealer')) {
      token = req.cookies.aquago_token_dealer;
    } else if (req.baseUrl.includes('/customer') || req.path.includes('/customer')) {
      token = req.cookies.aquago_token_customer;
    } else {
      token =
        req.cookies.aquago_token_admin ||
        req.cookies.aquago_token_partner ||
        req.cookies.aquago_token_dealer ||
        req.cookies.aquago_token_customer;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required. No token provided.' });
    return;
  }
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { userId: string; role: UserRole };
    userRepo.findById(decoded.userId).then((user) => {
      if (!user) {
        res.status(401).json({ error: 'User not found or session expired.' });
        return;
      }
      // Check if customer account is blocked
      if ((user as any).isBlocked) {
        res.status(403).json({
          error: 'Account blocked',
          message: (user as any).blockReason || 'Your account has been suspended by administration. Please contact support.',
        });
        return;
      }

      // Ensure user role has not been tampered with
      if (user.role !== decoded.role) {
        res.status(403).json({ error: 'Role mismatch. Access denied.' });
        return;
      }
      req.user = user;
      next();
    }).catch(next);
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const allowed = roles.map((r) => String(r).toLowerCase());
    if (!allowed.includes(String(req.user.role).toLowerCase())) {
      res.status(403).json({
        error: `Access denied. Role '${req.user.role}' is not authorized for this resource.`,
        requiredRoles: roles,
        userRole: req.user.role,
      });
      return;
    }
    next();
  };
}

export function requireApprovedPartner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const partner = req.user as PartnerUser;
  if (!partner || partner.role !== 'partner') {
    res.status(403).json({ error: 'Delivery partner access required.' });
    return;
  }

  if (partner.status === 'pending') {
    res.status(403).json({
      error: 'Waiting for admin approval',
      status: 'pending',
      appliedAt: partner.appliedAt,
      message: 'Your partner account is under review by our operations team. You will be notified once approved.',
    });
    return;
  }

  if (partner.status === 'rejected') {
    res.status(403).json({
      error: 'Partner application rejected',
      status: 'rejected',
      reason: partner.rejectionReason || 'Application details could not be verified.',
      canReapply: true,
    });
    return;
  }

  if (partner.status === 'suspended') {
    res.status(403).json({
      error: 'Partner account suspended',
      status: 'suspended',
      message: 'Your partner privileges have been temporarily suspended. Please contact operations admin.',
    });
    return;
  }

  next();
}
