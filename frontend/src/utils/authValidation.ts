export type AuthRole = 'customer' | 'dealer' | 'partner' | 'admin';
export type AuthMode = 'login' | 'signup';

export const AUTH_ADDRESS_MIN_LENGTH = 10;

const COMMON_PASSWORDS = new Set([
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'password123',
  'qwerty',
  'qwerty123',
  'admin123',
  'letmein',
  'welcome',
  'iloveyou',
  'aquago123',
]);

export function validatePasswordRule(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return 'This password is too common. Please choose a stronger password.';
  }
  return null;
}

export interface UnifiedAuthFormValues {
  role: AuthRole;
  mode: AuthMode;
  identifier: string;
  password: string;
  confirmPassword: string;
  name: string;
  businessName: string;
  contactName: string;
  mobile: string;
  email: string;
  address: string;
}

export interface ValidationResult {
  valid: boolean;
  fieldErrors: Record<string, string>;
  orderedFields: string[];
  summary: string;
}

const FIELD_LABELS: Record<string, string> = {
  identifier: 'Email or Mobile Number',
  businessName: 'Business Name',
  contactName: 'Contact Name',
  name: 'Full Name',
  phone: 'Mobile Number',
  email: 'Email Address',
  businessAddress: 'Business Address',
  homeAddress: 'Home Address',
  password: 'Password',
  confirmPassword: 'Confirm Password',
};

export function validateUnifiedAuthForm(values: UnifiedAuthFormValues): ValidationResult {
  const fieldErrors: Record<string, string> = {};
  const orderedFields: string[] = [];

  const pushError = (key: string, message: string) => {
    if (!fieldErrors[key]) {
      fieldErrors[key] = message;
      orderedFields.push(key);
    }
  };

  if (values.mode === 'login') {
    if (values.identifier.trim().length < 3) {
      pushError(
        'identifier',
        values.role === 'admin'
          ? 'Please enter your owner email or ID.'
          : 'Please enter your email or mobile number.'
      );
    }
    if (!values.password || values.password.length < 1) {
      pushError('password', 'Please enter your password.');
    }
  } else {
    const mobileDigits = values.mobile.replace(/\D/g, '');
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim());

    if (values.role === 'dealer') {
      if (values.businessName.trim().length < 2) {
        pushError('businessName', 'Business name must be at least 2 characters.');
      }
      if (values.contactName.trim().length < 2) {
        pushError('contactName', 'Contact name must be at least 2 characters.');
      }
      if (mobileDigits.length < 10 || mobileDigits.length > 15) {
        pushError('phone', 'Please enter a valid 10-digit mobile number.');
      }
      if (!emailOk) {
        pushError('email', 'Please enter a valid email address.');
      }
      if (values.address.trim().length < AUTH_ADDRESS_MIN_LENGTH) {
        pushError(
          'businessAddress',
          `Please enter your complete business address (at least ${AUTH_ADDRESS_MIN_LENGTH} characters).`
        );
      }
      const pwErr = validatePasswordRule(values.password);
      if (pwErr) pushError('password', pwErr);
    } else if (values.role === 'partner') {
      if (values.name.trim().length < 2) {
        pushError('name', 'Full name must be at least 2 characters.');
      }
      if (mobileDigits.length < 10 || mobileDigits.length > 15) {
        pushError('phone', 'Please enter a valid 10-digit mobile number.');
      }
      if (!emailOk) {
        pushError('email', 'Please enter a valid email address.');
      }
      if (values.address.trim().length < AUTH_ADDRESS_MIN_LENGTH) {
        pushError(
          'homeAddress',
          `Please enter your home address (at least ${AUTH_ADDRESS_MIN_LENGTH} characters).`
        );
      }
      const pwErr = validatePasswordRule(values.password);
      if (pwErr) pushError('password', pwErr);
      if (values.confirmPassword !== values.password) {
        pushError('confirmPassword', 'Passwords do not match.');
      }
    } else if (values.role === 'customer') {
      if (values.name.trim().length < 2) {
        pushError('name', 'Full name must be at least 2 characters.');
      }
      if (mobileDigits.length < 10 || mobileDigits.length > 15) {
        pushError('phone', 'Please enter a valid 10-digit mobile number.');
      }
      if (!emailOk) {
        pushError('email', 'Please enter a valid email address.');
      }
      const pwErr = validatePasswordRule(values.password);
      if (pwErr) pushError('password', pwErr);
      if (values.confirmPassword !== values.password) {
        pushError('confirmPassword', 'Passwords do not match.');
      }
    }
  }

  const missingLabels = orderedFields.map((f) => FIELD_LABELS[f] || f);
  const summary =
    missingLabels.length > 0 ? `Please check: ${missingLabels.join(', ')}.` : '';

  return {
    valid: orderedFields.length === 0,
    fieldErrors,
    orderedFields,
    summary,
  };
}

let lastReverseGeocodeAt = 0;

export async function reverseGeocodeCoordinates(lat: number, lng: number): Promise<string | null> {
  const now = Date.now();
  const elapsed = now - lastReverseGeocodeAt;
  if (elapsed < 1000) {
    await new Promise((r) => setTimeout(r, 1000 - elapsed));
  }
  lastReverseGeocodeAt = Date.now();

  const baseUrl = import.meta.env.VITE_API_URL || '/api/v1';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `${baseUrl}/auth/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: string; displayName?: string };
    const text = (data.address || data.displayName || '').trim();
    return text || null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}
