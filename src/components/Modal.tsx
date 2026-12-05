import type { ReactNode } from 'react';

interface ModalProps {
  id?: string;
  visible?: boolean;
  isOpen?: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
}

export default function Modal({ id, visible, isOpen, title, onClose, children }: ModalProps) {
  const show = visible ?? isOpen ?? false;
  if (!show) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div id={id} className="modal" onClick={handleBackdropClick}>
      <div className="modal-box glass">
        {title && (
          <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
            <h3 style={{ margin: 0 }}>{title}</h3>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-muted)' }}
              aria-label="Close modal"
            >
              ✕
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
