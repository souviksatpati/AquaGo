import dotenv from 'dotenv';
import crypto from 'crypto';
import { z } from 'zod';

dotenv.config();

const fallbackRuntimeSecret = crypto.randomBytes(32).toString('hex');

const rawEnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith('postgresql://') || v.startsWith('postgres://'),
      'DATABASE_URL must start with postgresql:// or postgres://'
    ),
  DIRECT_URL: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || v.startsWith('postgresql://') || v.startsWith('postgres://'),
      'DIRECT_URL must start with postgresql:// or postgres://'
    ),
  FRONTEND_URL: z.string().trim().url('FRONTEND_URL must be a valid URL').default('http://localhost:5173'),
  BACKEND_URL: z.string().trim().optional(),
  JWT_SECRET: z.string().trim().optional(),
  SESSION_SECRET: z.string().trim().optional(),
  ACCESS_TOKEN_EXPIRES_IN: z.string().trim().default('15m'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  STORAGE_DRIVER: z.enum(['database', 'local']).optional(),
  SESSION_DAYS_CUSTOMER: z.coerce.number().int().min(1).default(30),
  SESSION_DAYS_DEALER: z.coerce.number().int().min(1).default(30),
  SESSION_DAYS_PARTNER: z.coerce.number().int().min(1).default(30),
  SESSION_DAYS_ADMIN: z.coerce.number().int().min(1).default(7),
  ADMIN_EMAIL: z.string().trim().optional(),
  ADMIN_ID: z.string().trim().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().trim().default('AquaGo <no-reply@aquago.in>'),
  TZ: z.string().trim().default('Asia/Kolkata'),
});

const parsed = rawEnvSchema.safeParse(process.env);
if (!parsed.success) {
  const invalidNames = Array.from(
    new Set(parsed.error.issues.map((i) => i.path.join('.') || 'ENV'))
  );
  throw new Error(
    `Invalid or missing environment variable(s): ${invalidNames.join(', ')}. Check your .env or Render Environment settings.`
  );
}

const env = parsed.data;
const isProduction = env.NODE_ENV === 'production';
const effectiveAdminId = (env.ADMIN_EMAIL || env.ADMIN_ID || '').trim();

if (isProduction) {
  const missingProd: string[] = [];
  if (!env.JWT_SECRET && !env.SESSION_SECRET) missingProd.push('JWT_SECRET');
  if (missingProd.length > 0) {
    throw new Error(
      `Missing required production environment variable(s): ${missingProd.join(', ')}`
    );
  }
}

export const config = {
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  isProduction,
  backendUrl: (env.BACKEND_URL || `http://localhost:${env.PORT}`).replace(/\/$/, ''),
  frontendUrl: env.FRONTEND_URL.replace(/\/$/, ''),
  jwtSecret: env.JWT_SECRET || env.SESSION_SECRET || fallbackRuntimeSecret,
  sessionSecret: env.SESSION_SECRET || env.JWT_SECRET || fallbackRuntimeSecret,
  accessTokenExpiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
  cookieSameSite: env.COOKIE_SAMESITE,
  storageDriver: (isProduction ? 'database' : env.STORAGE_DRIVER || 'database') as 'database' | 'local',
  sessionDays: {
    customer: env.SESSION_DAYS_CUSTOMER,
    dealer: env.SESSION_DAYS_DEALER,
    partner: env.SESSION_DAYS_PARTNER,
    admin: env.SESSION_DAYS_ADMIN,
  },
  adminId: effectiveAdminId,
  adminPassword: env.ADMIN_PASSWORD || '',
  googleClientId: env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: env.GOOGLE_CLIENT_SECRET || '',
  smtp: {
    host: env.SMTP_HOST || '',
    port: env.SMTP_PORT,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM,
  },
  tz: env.TZ,
};
