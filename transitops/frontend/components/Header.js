'use client';

import { useAuth } from '@/frontend/contexts/AuthContext';
import { Menu, Bell, CalendarDays, ShieldCheck, Moon, Sun } from 'lucide-react';

export default function Header({ onMenuToggle, pageTitle, theme, onThemeToggle }) {
  const { user } = useAuth();
  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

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
        <button className="btn btn-ghost btn-icon" style={{ position: 'relative' }}>
          <Bell size={20} />
          <span style={{ position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-danger)' }}></span>
        </button>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Welcome, <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{user?.name?.split(' ')[0]}</span>
        </div>
      </div>
    </header>
  );
}
