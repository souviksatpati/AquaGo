const RAW_API_URL = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Extracts the backend API origin (e.g. "http://localhost:5000") when VITE_API_URL
 * is an absolute URL, or returns "" when proxied through Vite/same-origin.
 */
export function getApiOrigin(): string {
  if (RAW_API_URL.startsWith('http://') || RAW_API_URL.startsWith('https://')) {
    try {
      return new URL(RAW_API_URL).origin;
    } catch {
      return '';
    }
  }
  return '';
}

/**
 * Resolves product image URLs (such as "/uploads/products/..." or full URLs)
 * against the backend API origin. Falls back to an inline SVG water-jar graphic.
 */
export const WATER_JAR_FALLBACK_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none">
      <rect width="240" height="240" rx="28" fill="#EFF6FF"/>
      <rect x="86" y="34" width="68" height="20" rx="8" fill="#0284C7"/>
      <path d="M88 54h64l18 28c6 9 10 20 10 31v73c0 16-13 28-28 28H88c-15 0-28-12-28-28v-73c0-11 4-22 10-31l18-28z" fill="#BAE6FD" stroke="#0284C7" stroke-width="4"/>
      <path d="M64 128c18-10 36 10 56 0s38 10 56 0v56c0 13-11 24-24 24H88c-13 0-24-11-24-24v-56z" fill="#38BDF8" opacity="0.65"/>
      <path d="M120 82c0 0-16 18-16 29a16 16 0 0 0 32 0c0-11-16-29-16-29z" fill="#0284C7"/>
    </svg>`
  );

export function resolveMediaUrl(url?: string | null): string {
  if (!url || !url.trim()) return WATER_JAR_FALLBACK_SVG;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const origin = getApiOrigin();
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${origin}${normalizedPath}`;
}
