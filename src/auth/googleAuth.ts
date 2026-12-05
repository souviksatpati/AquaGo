/**
 * Google OAuth integration module.
 * Controlled by VITE_GOOGLE_AUTH_ENABLED (default false = hidden).
 */

export const isGoogleAuthEnabled: boolean =
  String(import.meta.env.VITE_GOOGLE_AUTH_ENABLED || 'false').toLowerCase() === 'true';

export function getGoogleOAuthStartUrl(role: 'customer' | 'partner'): string {
  const rawApi = import.meta.env.VITE_API_URL || '/api/v1';
  let backendOrigin = '';
  if (rawApi.startsWith('http://') || rawApi.startsWith('https://')) {
    try {
      backendOrigin = new URL(rawApi).origin;
    } catch {
      backendOrigin = '';
    }
  }
  return `${backendOrigin}/auth/google?role=${encodeURIComponent(role)}`;
}
