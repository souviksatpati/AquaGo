// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Backend OAuth 2.0 Authorization Code Flow Button
// ═══════════════════════════════════════════════════════════════════

interface ContinueWithGoogleButtonProps {
  role: 'customer' | 'partner';
  label?: string;
}

export default function ContinueWithGoogleButton({
  role,
  label = 'Continue with Google',
}: ContinueWithGoogleButtonProps) {
  const backendBase = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000').replace(/\/$/, '');

  const handleClick = () => {
    window.location.href = `${backendBase}/auth/google?role=${role}`;
  };

  return (
    <div style={{ marginTop: '0.85rem', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          marginBottom: '0.75rem',
          fontSize: '0.78rem',
          color: 'var(--text-muted, #64748b)',
        }}
      >
        <span style={{ flex: 1, height: '1px', background: 'rgba(148,163,184,0.3)' }} />
        <span>OR</span>
        <span style={{ flex: 1, height: '1px', background: 'rgba(148,163,184,0.3)' }} />
      </div>

      <button
        type="button"
        onClick={handleClick}
        className="btn-google-oauth"
        style={{
          width: '100%',
          minHeight: '46px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          borderRadius: '12px',
          border: '1.5px solid rgba(148, 163, 184, 0.35)',
          background: '#ffffff',
          color: '#0f172a',
          fontWeight: 700,
          fontSize: '0.94rem',
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>{label}</span>
      </button>
    </div>
  );
}
