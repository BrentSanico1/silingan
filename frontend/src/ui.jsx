import React from 'react';
import { Check } from 'lucide-react';
import silinganLogo from './assets/silingan-logo.png';

export const ROLE_LABEL = { RESIDENT: 'Resident', OFFICIAL: 'Barangay Official', ADMIN: 'System Administrator' };
export const ROLE_BADGE = { RESIDENT: 'badge-resident', OFFICIAL: 'badge-official', ADMIN: 'badge-admin' };

const AVATAR_COLORS = ['#1f3fa0', '#c0661a', '#2f7a4a', '#8a3b6e', '#3a6f86', '#a5452f', '#5a5f8f', '#6b7a2a'];

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function colorFor(name = '') {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function Avatar({ name, size, office }) {
  const cls = ['avatar', size, office ? 'office' : ''].filter(Boolean).join(' ');
  return <span className={cls} style={{ background: colorFor(name) }} aria-hidden="true">{initials(name)}</span>;
}

export function Alert({ kind = 'info', children }) {
  if (!children) return null;
  return <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Logo({ className }) {
  return (
    <div className={className}>
      <img src={silinganLogo} alt="" />
      <span>Silingan</span>
    </div>
  );
}

/** Two-column layout used by sign-in, password recovery, and onboarding screens. */
export function AuthShell({ title, lede, children }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo className="auth-brand" />
        <div className="auth-pitch">
          <h2>What's happening on your street.</h2>
          <p>Announcements, concerns, and everyday talk from the people who live on your street.</p>
          <ul>
            <li><Check size={16} /> Official notices straight from the barangay hall</li>
            <li><Check size={16} /> Report a broken streetlight and follow it to the fix</li>
            <li><Check size={16} /> Only verified residents see your barangay's feed</li>
          </ul>
        </div>
        <p className="auth-foot">Silingan — Cebuano for “neighbor.”</p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <Logo className="auth-brand auth-mobile-brand" />
          {title && <h1>{title}</h1>}
          {lede && <p className="lede">{lede}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}
