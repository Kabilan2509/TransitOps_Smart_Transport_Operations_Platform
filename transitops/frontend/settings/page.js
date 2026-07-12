'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useAuth } from '@/frontend/contexts/AuthContext';
import { Bell, CheckCircle, LogOut, MoonStar, Palette, Settings2, ShieldCheck, TableProperties, UserCircle2 } from 'lucide-react';

const DEFAULT_SETTINGS = {
  theme: 'light',
  notifications_refresh: true,
  show_operational_alerts: true,
  compact_tables: false,
};

export default function SettingsPage() {
  return <AppShell><SettingsContent /></AppShell>;
}

function SettingsContent() {
  const { user, logout } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem('transitops-settings');
    const theme = window.localStorage.getItem('transitops-theme') || 'light';
    const parsed = stored ? JSON.parse(stored) : {};
    setSettings({ ...DEFAULT_SETTINGS, ...parsed, theme });
  }, []);

  const updateSetting = (key, value) => {
    const next = { ...settings, [key]: value };
    setSettings(next);

    const { theme, ...rest } = next;
    window.localStorage.setItem('transitops-settings', JSON.stringify(rest));

    if (key === 'theme') {
      window.localStorage.setItem('transitops-theme', value);
      document.documentElement.dataset.theme = value;
    }

    if (key === 'compact_tables') {
      document.documentElement.dataset.tables = value ? 'compact' : 'comfortable';
    }

    window.dispatchEvent(new CustomEvent('transitops-settings-changed', { detail: next }));

    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Customize the workspace, preferences, and operator experience.</p>
        </div>
        {saved && (
          <span className="badge badge-success">
            <CheckCircle size={14} />
            Saved
          </span>
        )}
      </div>

      <div className="settings-grid">
        <section className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Account</h3>
              <p className="filter-panel-text">Current signed-in operator and access posture.</p>
            </div>
          </div>
          <div className="settings-stack">
            <div className="settings-profile-card">
              <div className="settings-profile-icon"><UserCircle2 size={28} /></div>
              <div>
                <h4>{user?.name}</h4>
                <p>{user?.email}</p>
                <span className="badge badge-info" style={{ marginTop: 8 }}>{user?.role}</span>
              </div>
            </div>
            <div className="settings-inline-card">
              <ShieldCheck size={18} />
              <div>
                <strong>Role-based access is active</strong>
                <p>Navigation and actions are filtered by your assigned role.</p>
              </div>
            </div>
            <button className="btn btn-danger" onClick={logout}><LogOut size={16} /> Sign Out</button>
          </div>
        </section>

        <section className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Appearance</h3>
              <p className="filter-panel-text">Switch the dashboard look and operator density preferences.</p>
            </div>
          </div>
          <div className="settings-stack">
            <div className="settings-option">
              <div className="settings-option-copy">
                <div className="settings-option-title"><Palette size={16} /> Theme mode</div>
                <p>Choose the workspace look inspired by the mockup or the darker operations view.</p>
              </div>
              <div className="segmented-control">
                <button className={`segmented-btn ${settings.theme === 'light' ? 'active' : ''}`} onClick={() => updateSetting('theme', 'light')}>Light</button>
                <button className={`segmented-btn ${settings.theme === 'dark' ? 'active' : ''}`} onClick={() => updateSetting('theme', 'dark')}>Dark</button>
              </div>
            </div>

            <div className="settings-option">
              <div className="settings-option-copy">
                <div className="settings-option-title"><TableProperties size={16} /> Compact tables</div>
                <p>Reduce spacing for denser records on fleet and trip tables.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={settings.compact_tables} onChange={(e) => updateSetting('compact_tables', e.target.checked)} />
                <span className="switch-slider"></span>
              </label>
            </div>
          </div>
        </section>

        <section className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Operations</h3>
              <p className="filter-panel-text">Tune how the dashboard surfaces live fleet signals.</p>
            </div>
          </div>
          <div className="settings-stack">
            <div className="settings-option">
              <div className="settings-option-copy">
                <div className="settings-option-title"><Bell size={16} /> Refresh notifications automatically</div>
                <p>Keep the bell synced with maintenance, trip, and compliance alerts every 30 seconds.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={settings.notifications_refresh} onChange={(e) => updateSetting('notifications_refresh', e.target.checked)} />
                <span className="switch-slider"></span>
              </label>
            </div>

            <div className="settings-option">
              <div className="settings-option-copy">
                <div className="settings-option-title"><Settings2 size={16} /> Show operational alert cards</div>
                <p>Keep the dashboard `Action Required` and exception-driven visibility enabled.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={settings.show_operational_alerts} onChange={(e) => updateSetting('show_operational_alerts', e.target.checked)} />
                <span className="switch-slider"></span>
              </label>
            </div>
          </div>
        </section>

        <section className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Workspace Summary</h3>
              <p className="filter-panel-text">A quick snapshot of the active dashboard profile for this browser.</p>
            </div>
          </div>
          <div className="settings-summary-grid">
            <div className="settings-summary-card">
              <MoonStar size={18} />
              <strong>{settings.theme === 'light' ? 'Light Mode' : 'Dark Mode'}</strong>
              <span>Current visual theme</span>
            </div>
            <div className="settings-summary-card">
              <Bell size={18} />
              <strong>{settings.notifications_refresh ? 'Auto Refresh On' : 'Auto Refresh Off'}</strong>
              <span>Notification behavior</span>
            </div>
            <div className="settings-summary-card">
              <TableProperties size={18} />
              <strong>{settings.compact_tables ? 'Compact Tables' : 'Comfortable Tables'}</strong>
              <span>Data density mode</span>
            </div>
            <div className="settings-summary-card">
              <Settings2 size={18} />
              <strong>{settings.show_operational_alerts ? 'Alerts Visible' : 'Alerts Hidden'}</strong>
              <span>Dashboard attention layer</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
