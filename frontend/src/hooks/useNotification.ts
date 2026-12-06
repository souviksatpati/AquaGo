import { useState, useCallback } from 'react';
import type { NotificationType } from '../types';

interface NotificationState {
  message: string;
  type: NotificationType;
  visible: boolean;
}

export function useNotification() {
  const [notification, setNotification] = useState<NotificationState>({
    message: '',
    type: 'success',
    visible: false,
  });

  const showNotification = useCallback((message: string, type: NotificationType = 'success') => {
    setNotification({ message, type, visible: true });
    setTimeout(() => {
      setNotification((prev) => ({ ...prev, visible: false }));
    }, 3500);
  }, []);

  const hideNotification = useCallback(() => {
    setNotification((prev) => ({ ...prev, visible: false }));
  }, []);

  return { notification, showNotification, hideNotification };
}
