'use client';

import { useEffect, useState } from 'react';
import { useAuth, useApi } from '@/frontend/contexts/AuthContext';
import { Menu, Bell, CalendarDays, ShieldCheck, Moon, Sun } from 'lucide-react';

export default function Header({ onMenuToggle, pageTitle, theme, onThemeToggle }) {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const res = await apiFetch('/api/notifications');
        const data = await res.json();
        if (!active) return;
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      } catch (error) {
        console.error(error);
      }
    };

    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [apiFetch]);

  const formatTimestamp = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString();
  };

  return (
    <header className="header">
      <div className="header-left">
        <button className="mobile-menu-btn" onClick={onMenuToggle}>
          <Menu size={22} />
        </button>
        <div>
          <h2 className="header-title">{pageTitle}</h2>
          <p className="header-subtitle">Live fleet coordination, compliance, maintenance, and cost visibility</p>
        </div>
      </div>
      <div className="header-right">
        <div className="header-pill">
          <CalendarDays size={14} />
          {today}
        </div>
        <div className="header-pill header-pill-accent">
          <ShieldCheck size={14} />
          RBAC secured
        </div>
        <button className="theme-toggle" onClick={onThemeToggle} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          <span>{theme === 'light' ? 'Dark' : 'Light'} mode</span>
        </button>
        <div className="notification-wrap">
          <button className="btn btn-ghost btn-icon notification-btn" style={{ position: 'relative' }} onClick={() => setNotificationOpen((open) => !open)} aria-label="Open notifications">
            <Bell size={20} />
            {unreadCount > 0 && <span className="notification-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </button>
          {notificationOpen && (
            <div className="notification-panel">
              <div className="notification-panel-head">
                <h3>Notifications</h3>
                <span className="badge badge-info">{unreadCount}</span>
              </div>
              <div className="notification-panel-list">
                {notifications.map((notification) => (
                  <div className="notification-item" key={notification.id}>
                    <div className={`notification-indicator ${notification.type}`}></div>
                    <div className="notification-content">
                      <div className="notification-title-row">
                        <strong>{notification.title}</strong>
                        <span>{notification.meta}</span>
                      </div>
                      <p>{notification.message}</p>
                      <small>{formatTimestamp(notification.createdAt)}</small>
                    </div>
                  </div>
                ))}
                {notifications.length === 0 && (
                  <div className="notification-empty">No active alerts right now.</div>
                )}
              </div>
            </div>
          )}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Welcome, <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{user?.name?.split(' ')[0]}</span>
        </div>
      </div>
    </header>
  );
}
