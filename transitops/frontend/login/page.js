'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthProvider, useAuth } from '@/frontend/contexts/AuthContext';
import { Mail, Lock, LogIn, AlertCircle, ShieldCheck, Truck, Wrench, BarChart3 } from 'lucide-react';

const DEMO_CREDENTIALS = [
  { email: 'admin@transitops.com', pass: 'admin123', role: 'Fleet Manager' },
  { email: 'driver@transitops.com', pass: 'driver123', role: 'Driver Operations' },
  { email: 'safety@transitops.com', pass: 'safety123', role: 'Safety Officer' },
  { email: 'finance@transitops.com', pass: 'finance123', role: 'Financial Analyst' },
];

const PLATFORM_PILLARS = [
  {
    icon: Truck,
    title: 'Dispatch Control',
    text: 'Coordinate vehicles, drivers, trip demand, and capacity with fewer conflicts.',
  },
  {
    icon: Wrench,
    title: 'Maintenance Discipline',
    text: 'Move assets into shop status automatically and keep unsafe vehicles out of dispatch.',
  },
  {
    icon: BarChart3,
    title: 'Operational Analytics',
    text: 'Track utilization, fuel efficiency, and ROI from one transport command center.',
  },
];

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const router = useRouter();

  if (user) { router.replace('/dashboard'); return null; }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) { setError('Please enter email and password'); return; }
    setLoading(true);
    const result = await login(email, password);
    if (result.success) {
      router.push('/dashboard');
    } else {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <div className="login-page">
      <div className="login-bg">
        <div className="login-bg-orb login-bg-orb-1"></div>
        <div className="login-bg-orb login-bg-orb-2"></div>
        <div className="login-bg-orb login-bg-orb-3"></div>
      </div>
      <div className="login-shell">
        <section className="login-showcase">
          <div className="login-showcase-badge">Hackathon-ready workflow</div>
          <h1 className="login-showcase-title">Run your entire transport operation from one control room.</h1>
          <p className="login-showcase-text">
            Digitize vehicle registration, driver compliance, trip dispatch, maintenance workflow,
            fuel tracking, and fleet analytics with role-based access.
          </p>

          <div className="login-showcase-grid">
            {PLATFORM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div className="login-showcase-card" key={pillar.title}>
                  <div className="login-showcase-icon"><Icon size={18} /></div>
                  <div>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.text}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="login-checklist">
            <div className="login-checklist-item"><ShieldCheck size={16} /> Secure login with role-based access control</div>
            <div className="login-checklist-item"><ShieldCheck size={16} /> Automatic status transitions for vehicles and drivers</div>
            <div className="login-checklist-item"><ShieldCheck size={16} /> Dashboard KPIs, maintenance visibility, and cost insights</div>
          </div>
        </section>

        <div className="login-card">
          <div className="login-brand">
            <div className="login-brand-icon">TO</div>
            <h1 className="login-brand-title">TransitOps</h1>
            <p className="login-brand-subtitle">Smart Transport Operations Platform</p>
          </div>

          {error && (
            <div className="login-error">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="email"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="Enter your email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="password"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}>
              {loading ? <div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }}></div> : <><LogIn size={18} /> Sign In</>}
            </button>
          </form>

          <div className="demo-credentials">
            <p className="demo-credentials-title">Demo Credentials</p>
            <div className="demo-credentials-list">
              {DEMO_CREDENTIALS.map((c) => (
                <div key={c.email} className="demo-credential-row">
                  <div>
                    <span className="demo-credential-email">{c.email}</span>
                    <p className="demo-credential-password">Password: {c.pass}</p>
                  </div>
                  <span className="badge badge-info" style={{ fontSize: 10 }}>{c.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginForm />
    </AuthProvider>
  );
}
