import dotenv from 'dotenv';
import crypto from 'crypto';
dotenv.config();

const fallbackRuntimeSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  backendUrl: (process.env.BACKEND_URL || `http://localhost:${process.env.PORT || '5000'}`).replace(/\/$/, ''),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
  jwtSecret: process.env.JWT_SECRET || process.env.SESSION_SECRET || fallbackRuntimeSecret,
  sessionSecret: process.env.SESSION_SECRET || process.env.JWT_SECRET || fallbackRuntimeSecret,
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m',
  sessionDays: {
    customer: parseInt(process.env.SESSION_DAYS_CUSTOMER || '30', 10),
    dealer: parseInt(process.env.SESSION_DAYS_DEALER || '30', 10),
    partner: parseInt(process.env.SESSION_DAYS_PARTNER || '30', 10),
    admin: parseInt(process.env.SESSION_DAYS_ADMIN || '7', 10),
  },
  adminId: (process.env.ADMIN_ID || '').trim(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    from: (process.env.MAIL_FROM || 'AquaGo <no-reply@aquago.in>').trim(),
  },
};
