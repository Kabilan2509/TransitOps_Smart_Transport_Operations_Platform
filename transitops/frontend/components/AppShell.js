'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AuthProvider, useAuth } from '@/frontend/contexts/AuthContext';
import Sidebar from './Sidebar';
import Header from './Header';

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/vehicles': 'Vehicle Registry',
  '/drivers': 'Driver Management',
  '/trips': 'Trip Management',
  '/maintenance': 'Maintenance Logs',
  '/fuel-expenses': 'Fuel & Expenses',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
};

function AppContent({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('transitops-theme') || 'light';
    setTheme(savedTheme);
    document.documentElement.dataset.theme = savedTheme;
    const savedSettings = JSON.parse(window.localStorage.getItem('transitops-settings') || '{}');
    document.documentElement.dataset.tables = savedSettings.compact_tables ? 'compact' : 'comfortable';
  }, []);

  useEffect(() => {
    const syncSettings = (event) => {
      const nextTheme = event?.detail?.theme || window.localStorage.getItem('transitops-theme') || 'light';
      const savedSettings = event?.detail || JSON.parse(window.localStorage.getItem('transitops-settings') || '{}');
      setTheme(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
      document.documentElement.dataset.tables = savedSettings.compact_tables ? 'compact' : 'comfortable';
    };

    window.addEventListener('transitops-settings-changed', syncSettings);
    return () => window.removeEventListener('transitops-settings-changed', syncSettings);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem('transitops-theme', nextTheme);
  };

  if (loading) {
    return (
      <div className="loading-spinner" style={{ height: '100vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (!user) return null;

  const pageTitle = PAGE_TITLES[pathname] || 'TransitOps';

  return (
    <div className="app-layout">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <Header
        onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
        pageTitle={pageTitle}
        theme={theme}
        onThemeToggle={toggleTheme}
      />
      <main className="main-content animate-fade-in">
        {children}
      </main>
    </div>
  );
}

export default function AppShell({ children }) {
  return (
    <AuthProvider>
      <AppContent>{children}</AppContent>
    </AuthProvider>
  );
}
