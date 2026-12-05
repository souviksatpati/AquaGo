// ═══════════════════════════════════════════
//  AquaGo – In-App Notification Bell & Center
// ═══════════════════════════════════════════

import { useState, useEffect, useRef, useCallback } from 'react';
import { apiAdmin, apiPartner, apiCustomer } from '../services/api';
import type { AppNotification } from '../types';

interface NotificationBellProps {
  role: 'admin' | 'partner' | 'customer';
}

export default function NotificationBell({ role }: NotificationBellProps) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      let res: { notifications: AppNotification[]; unreadCount: number };
      if (role === 'admin') {
        res = await apiAdmin.getNotifications();
      } else if (role === 'partner') {
        res = await apiPartner.getNotifications();
      } else {
        res = await apiCustomer.getNotifications();
      }
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // Ignore network silent poll failures
    }
  }, [role]);

  // Initial load and periodic polling (every 15s, pause on hidden tab)
  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close drawer on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (id: string) => {
    try {
      if (role === 'admin') await apiAdmin.markNotificationRead(id);
      else if (role === 'partner') await apiPartner.markNotificationRead(id);
      else await apiCustomer.markNotificationRead(id);

      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      if (role === 'admin') await apiAdmin.markAllNotificationsRead();
      else if (role === 'partner') await apiPartner.markAllNotificationsRead();
      else await apiCustomer.markAllNotificationsRead();

      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'order':
        return '📦';
      case 'stock':
        return '🏭';
      case 'partner':
        return '🛵';
      case 'cash':
        return '💵';
      case 'rating':
        return '⭐';
      default:
        return '🔔';
    }
  };

  return (
    <div className="notification-bell-container" ref={containerRef}>
      <button
        className="notification-bell-btn"
        onClick={() => setIsOpen(!isOpen)}
        title="Notifications"
        aria-label="View notifications"
      >
        <span className="bell-emoji">🔔</span>
        {unreadCount > 0 && (
          <span className="bell-badge-count">{unreadCount > 9 ? '9+' : unreadCount}</span>
        )}
      </button>

      {isOpen && (
        <div className="notification-popover glass">
          <div className="popover-header">
            <div>
              <strong>Notifications</strong>
              {unreadCount > 0 && <span className="unread-dot-badge ml-xs">{unreadCount} new</span>}
            </div>
            {unreadCount > 0 && (
              <button
                className="mark-all-read-btn"
                onClick={handleMarkAllRead}
                disabled={loading}
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="popover-body">
            {notifications.length === 0 ? (
              <div className="empty-notif-box">
                <span>🎉</span>
                <p>You're all caught up! No notifications.</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                  onClick={() => !n.isRead && handleMarkAsRead(n.id)}
                >
                  <span className="notif-icon">{getTypeIcon(n.type)}</span>
                  <div className="notif-content">
                    <div className="notif-title-row">
                      <strong>{n.title}</strong>
                      <span className="notif-time">
                        {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="notif-message">{n.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
