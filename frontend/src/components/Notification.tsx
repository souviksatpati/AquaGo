import type { NotificationType } from '../types';

interface NotificationProps {
  message: string;
  type: NotificationType;
  visible: boolean;
}

export default function Notification({ message, type, visible }: NotificationProps) {
  if (!visible) return null;

  return (
    <div className={`notification ${type === 'error' ? 'error' : ''}`}>
      <span>{type === 'error' ? '✕' : '✓'}</span>
      <span>{message}</span>
    </div>
  );
}
