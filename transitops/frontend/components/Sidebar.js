'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/frontend/contexts/AuthContext';
import { LayoutDashboard, Truck, Users, Map, Wrench, Fuel, BarChart3, Settings, LogOut } from 'lucide-react';

const ROLE_LABELS = {
  fleet_manager: 'Fleet Manager',
  driver: 'Driver Operations',
  safety_officer: 'Safety Officer',
  financial_analyst: 'Financial Analyst',
};

const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['fleet_manager', 'driver', 'safety_officer', 'financial_analyst'] },
    ],
  },
  {
    title: 'Operations',
    items: [
      { href: '/vehicles', label: 'Vehicles', icon: Truck, roles: ['fleet_manager', 'driver'] },
      { href: '/drivers', label: 'Drivers', icon: Users, roles: ['fleet_manager', 'driver', 'safety_officer'] },
      { href: '/trips', label: 'Trips', icon: Map, roles: ['fleet_manager', 'driver', 'safety_officer'] },
    ],
  },
  {
    title: 'Management',
    items: [
      { href: '/maintenance', label: 'Maintenance', icon: Wrench, roles: ['fleet_manager'] },
      { href: '/fuel-expenses', label: 'Fuel & Expenses', icon: Fuel, roles: ['fleet_manager', 'financial_analyst'] },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { href: '/reports', label: 'Reports', icon: BarChart3, roles: ['fleet_manager', 'financial_analyst'] },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { href: '/settings', label: 'Settings', icon: Settings, roles: ['fleet_manager', 'driver', 'safety_officer', 'financial_analyst'] },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const role = user?.role || 'driver';

  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">TO</div>
          <div>
            <span className="sidebar-brand-text">TransitOps</span>
            <div className="sidebar-brand-subtext">Smart Transport Operations Platform</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_SECTIONS.map(section => {
            const visibleItems = section.items.filter(item => item.roles.includes(role));
            if (visibleItems.length === 0) return null;
            return (
              <div className="sidebar-section" key={section.title}>
                <div className="sidebar-section-title">{section.title}</div>
                {visibleItems.map(item => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`sidebar-link ${isActive ? 'active' : ''}`}
                      onClick={onClose}
                    >
                      <Icon className="sidebar-icon" size={20} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-label">Authenticated workspace</div>
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {user?.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{ROLE_LABELS[role]}</div>
            </div>
          </div>
          <button className="sidebar-link" onClick={logout} style={{ marginTop: 8, color: 'var(--accent-danger)' }}>
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
