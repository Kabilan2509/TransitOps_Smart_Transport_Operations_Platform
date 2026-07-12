'use client';

import { useAuth } from '@/app/contexts/AuthContext';
import { Menu, Bell } from 'lucide-react';

export default function Header({ onMenuToggle, pageTitle }) {
  const { user } = useAuth();

  return (
    <header className="header">
      <div className="header-left">
        <button className="mobile-menu-btn" onClick={onMenuToggle}>
          <Menu size={22} />
        </button>
        <div>
          <h2 className="header-title">{pageTitle}</h2>
        </div>
      </div>
      <div className="header-right">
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
