import React, { useState, useEffect } from 'react';
import {
  Home, AlertTriangle, Megaphone, ShieldCheck, UserRound, KeyRound, LogOut,
  PanelLeftClose, PanelLeftOpen, MapPin, Bell
} from 'lucide-react';
import { PASSWORD_RULES, apiFetch } from './api.js';
import { requestFcmToken } from './firebase.js';
import ForgotPassword from './components/ForgotPassword.jsx';
import ResetPassword from './components/ResetPassword.jsx';
import ProfilePage from './components/ProfilePage.jsx';
import ChangePassword from './components/ChangePassword.jsx';
import BarangaySelection from './components/BarangaySelection.jsx';
import BarangayAdministration from './components/BarangayAdministration.jsx';
import LocationVerification from './components/LocationVerification.jsx';
import Feed from './components/Feed.jsx';
import ModerationQueue from './components/ModerationQueue.jsx';
import RoleManagement from './components/RoleManagement.jsx';
import { AuthShell, Alert, Avatar, Logo, ROLE_LABEL } from './ui.jsx';

const isResetPath = () => window.location.pathname.replace(/\/+$/, '') === '/reset-password';

function readGoogleLoginResult() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('oauth_token');
  if (!token) return null;
  return {
    token,
    user: {
      email: params.get('oauth_email') || '',
      name: params.get('oauth_name') || '',
      role: params.get('oauth_role') || 'RESIDENT'
    }
  };
}

function readCollapsed() {
  try { return localStorage.getItem('silingan_nav_collapsed') === '1'; } catch { return false; }
}

const PAGE_TITLES = {
  home: 'Home',
  concerns: 'Concerns',
  official: 'Official notices',
  admin: 'Barangays',
  moderation: 'Moderation',
  roles: 'Role management',
  profile: 'Profile',
  security: 'Password & security'
};

export default function App() {
  const [googleLogin] = useState(readGoogleLoginResult);
  const [user, setUser] = useState(() => {
    if (googleLogin) return googleLogin.user;
    const saved = localStorage.getItem('silingan_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => googleLogin?.token || localStorage.getItem('silingan_token') || '');
  const [isRegistering, setIsRegistering] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'RESIDENT' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  // Screens shown when signed out: 'auth' (sign in / register), 'forgot', 'reset'
  const [authView, setAuthView] = useState(() => (isResetPath() ? 'reset' : 'auth'));
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get('token') || '');
  const [notice, setNotice] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('oauth_error') || '');
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [profileReload, setProfileReload] = useState(0);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [posts, setPosts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    if (googleLogin || window.location.hash.startsWith('#oauth_error=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [googleLogin]);

  useEffect(() => {
    if (user) {
      localStorage.setItem('silingan_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('silingan_user');
    }
  }, [user]);

  useEffect(() => {
    if (token) {
      localStorage.setItem('silingan_token', token);
    } else {
      localStorage.removeItem('silingan_token');
    }
  }, [token]);

  useEffect(() => {
    try { localStorage.setItem('silingan_nav_collapsed', collapsed ? '1' : '0'); } catch { /* storage unavailable */ }
  }, [collapsed]);

  useEffect(() => {
    if (!user || !token) {
      setProfile(null);
      setProfileError('');
      return;
    }
    let active = true;
    setProfileError('');
    apiFetch('/api/users/me', { token })
      .then((loadedProfile) => {
        if (!active) return;
        setProfile(loadedProfile);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) handleUnauthorized(err.message);
        else setProfileError(err.message || 'Unable to load your account.');
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.email, profileReload]);

  useEffect(() => {
    const isVerified = profile?.locationVerified || profile?.locationConfirmedByUser;
    if (!user || !token || !profile?.barangayId || !isVerified) {
      setPosts([]);
      return;
    }
    let active = true;
    apiFetch('/api/posts', { token })
      .then((loadedPosts) => { if (active) setPosts(loadedPosts); })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) handleUnauthorized(err.message);
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.email, profile?.barangayId, profile?.locationVerified, profile?.locationConfirmedByUser]);

  useEffect(() => {
    if (!user || !token) return;
    requestFcmToken().then((fcmToken) => fcmToken && apiFetch('/api/users/me/fcm-token', { method: 'PUT', token, body: { token: fcmToken } }))
      .catch(() => { /* Notifications remain optional when permission/configuration is unavailable. */ });
  }, [token, user?.email]);

  useEffect(() => {
    if (!user || !token) { setNotifications([]); return; }
    let active = true;
    const load = () => apiFetch('/api/notifications', { token })
      .then((items) => { if (active) setNotifications(items); })
      .catch((err) => { if (err.status === 401) handleUnauthorized(err.message); });
    load();
    const timer = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.email]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
    const payload = isRegistering
      ? { name: form.name, email: form.email, password: form.password, role: form.role }
      : { email: form.email, password: form.password };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      setToken(data.token);
      setUser({ email: data.email, name: data.name, role: data.role });
      setForm({ name: '', email: '', password: '', role: 'RESIDENT' });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setToken('');
    setActiveTab('home');
    localStorage.removeItem('silingan_user');
    localStorage.removeItem('silingan_token');
  };

  // Called when the backend answers 401 (expired token, or password changed elsewhere).
  const handleUnauthorized = (message) => {
    handleLogout();
    setNotice(message || 'Your session has ended. Please log in again.');
  };

  const finishReset = (message) => {
    window.history.replaceState(null, '', '/');
    setAuthView('auth');
    setIsRegistering(false);
    setError('');
    setNotice(message);
  };

  const switchMode = (registering) => {
    setIsRegistering(registering);
    setError('');
    setNotice('');
  };

  // A reset link always shows the reset screen, even if someone is signed in on this browser.
  if (authView === 'reset') {
    return (
      <AuthShell>
        <ResetPassword token={resetToken} onDone={(msg) => {
          // A successful reset revokes every session, so clear any stale local login.
          if (msg) { handleLogout(); }
          finishReset(msg);
        }} />
      </AuthShell>
    );
  }

  if (!user && authView === 'forgot') {
    return (
      <AuthShell>
        <ForgotPassword onBack={() => { setAuthView('auth'); setNotice(''); }} />
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell
        title={isRegistering ? 'Join your barangay' : 'Welcome back'}
        lede={isRegistering ? 'Create an account to see what your neighbors are talking about.' : 'Sign in to catch up with your barangay.'}
      >
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={!isRegistering} className={isRegistering ? '' : 'active'} onClick={() => switchMode(false)}>
            Sign in
          </button>
          <button role="tab" aria-selected={isRegistering} className={isRegistering ? 'active' : ''} onClick={() => switchMode(true)}>
            Create account
          </button>
        </div>

        {!error && <Alert kind="success">{notice}</Alert>}
        <Alert kind="error">{error}</Alert>

        <form onSubmit={handleAuth} className="form" autoComplete="off">
          {isRegistering && (
            <div className="field">
              <label className="field-label" htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                className="input"
                type="text"
                placeholder="Juan dela Cruz"
                value={form.name}
                autoComplete="off"
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              placeholder="juan@example.com"
              value={form.email}
              autoComplete="new-password"
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label className="field-label" htmlFor="auth-password">Password</label>
              {!isRegistering && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => { setAuthView('forgot'); setError(''); setNotice(''); }}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="auth-password"
              className="input"
              type="password"
              placeholder="••••••••"
              value={form.password}
              autoComplete="new-password"
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            {isRegistering && <span className="hint">{PASSWORD_RULES}</span>}
          </div>

          {isRegistering && (
            <div className="field">
              <label className="field-label" htmlFor="auth-role">I am a…</label>
              <select
                id="auth-role"
                className="input"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="RESIDENT">Resident</option>
                <option value="OFFICIAL">Barangay Official</option>
                <option value="ADMIN">System Administrator</option>
              </select>
            </div>
          )}

          <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
            {loading ? 'Please wait…' : (isRegistering ? 'Create account' : 'Sign in')}
          </button>
        </form>

        <div className="divider">or</div>
        <a href="http://localhost:8080/oauth2/authorization/google" className="btn btn-ghost btn-block">
          <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          {isRegistering ? 'Sign up with Google' : 'Continue with Google'}
        </a>
        {isRegistering && (
          <p className="hint" style={{ textAlign: 'center', marginTop: 8 }}>
            New Google accounts are created as residents.
          </p>
        )}

        <details className="role-note">
          <summary>What can each role do?</summary>
          <dl>
            <dt>Resident</dt><dd>Read the feed, post, report concerns, comment</dd>
            <dt>Official</dt><dd>Publish notices, update concern status</dd>
            <dt>Admin</dt><dd>Register barangays and their boundaries</dd>
          </dl>
        </details>
      </AuthShell>
    );
  }

  if (!profile) {
    if (profileError) {
      return (
        <AuthShell title="We couldn't load your account" lede="The server didn't return your profile.">
          <Alert kind="error">{profileError}</Alert>
          <div className="form">
            <button className="btn btn-primary btn-block" onClick={() => setProfileReload((count) => count + 1)}>Try again</button>
            <button className="btn btn-ghost btn-block" onClick={handleLogout}>Log out</button>
          </div>
        </AuthShell>
      );
    }
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><p className="hint">Loading your account…</p></div>;
  }

  if (!profile.barangayId && user.role !== 'ADMIN') {
    return (
      <BarangaySelection
        token={token}
        onUnauthorized={handleUnauthorized}
        onLogout={handleLogout}
        onSelected={(selected) => {
          setProfile(selected);
          setUser({ ...user, name: selected.name });
        }}
      />
    );
  }

  if (!profile.locationVerified && !profile.locationConfirmedByUser && user.role !== 'ADMIN') {
    return (
      <LocationVerification
        token={token}
        barangayName={profile.barangayName}
        onUnauthorized={handleUnauthorized}
        onLogout={handleLogout}
        onVerified={(verifiedProfile) => setProfile(verifiedProfile)}
        onChooseBarangay={(updatedProfile) => setProfile(updatedProfile)}
      />
    );
  }

  const barangayName = profile.barangayName;

  const mainNav = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'concerns', label: 'Concerns', icon: AlertTriangle },
    { id: 'official', label: 'Official notices', icon: Megaphone },
    ...(user.role === 'ADMIN' ? [{ id: 'admin', label: 'Barangays', icon: ShieldCheck }] : []),
    ...(['ADMIN', 'OFFICIAL'].includes(user.role) ? [{ id: 'moderation', label: 'Moderation', icon: ShieldCheck }] : []),
    ...(user.role === 'ADMIN' ? [{ id: 'roles', label: 'Roles', icon: ShieldCheck }] : [])
  ];
  const accountNav = [
    { id: 'profile', label: 'Profile', icon: UserRound },
    { id: 'security', label: 'Password', icon: KeyRound }
  ];

  const navButton = (item) => {
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        className={`nav-item${activeTab === item.id ? ' active' : ''}`}
        onClick={() => setActiveTab(item.id)}
        data-label={item.label}
        aria-label={collapsed ? item.label : undefined}
        aria-current={activeTab === item.id ? 'page' : undefined}
      >
        <Icon size={20} strokeWidth={activeTab === item.id ? 2.25 : 1.75} />
        <span className="nav-label">{item.label}</span>
      </button>
    );
  };

  const isFeedTab = ['home', 'concerns', 'official'].includes(activeTab);
  const myConcerns = posts.filter((p) => p.category === 'Concern' && p.author.name === user.name);
  const openConcerns = posts.filter((p) => p.category === 'Concern' && p.status !== 'RESOLVED');
  const notices = posts.filter((p) => p.author.role === 'OFFICIAL' && p.category === 'Announcement').slice(0, 3);
  const unreadNotifications = notifications.filter((item) => !item.read).length;
  const openNotification = async (item) => {
    if (!item.read) {
      try {
        const updated = await apiFetch(`/api/notifications/${item.id}/read`, { method: 'PATCH', token });
        setNotifications((all) => all.map((current) => current.id === updated.id ? updated : current));
      } catch (err) { if (err.status === 401) handleUnauthorized(err.message); }
    }
    setNotificationsOpen(false);
    setActiveTab(item.type === 'OFFICIAL_ANNOUNCEMENT' ? 'official' : item.type === 'CONCERN_STATUS' ? 'concerns' : 'home');
  };

  return (
    <div className="shell">
      <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
        <div className="sidebar-top">
          <Logo className="sidebar-logo" />
          <button
            className="collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        <nav className="nav" aria-label="Main">
          {mainNav.map(navButton)}
        </nav>
        <div className="nav-section">Account</div>
        <nav className="nav" aria-label="Account">
          {accountNav.map(navButton)}
        </nav>

        <div className="sidebar-user">
          <button onClick={() => setActiveTab('profile')} aria-label="Open profile" title={user.name} style={{ display: 'flex' }}>
            <Avatar name={user.name} size="sm" />
          </button>
          <div className="who">
            <b>{user.name}</b>
            <small>{ROLE_LABEL[user.role] || user.role}</small>
          </div>
          <button className="icon-btn" onClick={handleLogout} aria-label="Log out" title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <h1>{PAGE_TITLES[activeTab]}</h1>
          <div className="topbar-actions">
            <div className="notifications-wrap">
              <button className="icon-btn notification-button" onClick={() => setNotificationsOpen((value) => !value)} aria-label="Notifications" aria-expanded={notificationsOpen}>
                <Bell size={19} />
                {unreadNotifications > 0 && <span className="notification-count">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>}
              </button>
              {notificationsOpen && (
                <div className="notification-menu">
                  <b>Notifications</b>
                  {notifications.length === 0 ? <p>No notifications yet.</p> : notifications.map((item) => (
                    <button key={item.id} className={`notification-item${item.read ? '' : ' unread'}`} onClick={() => openNotification(item)}>
                      <strong>{item.title}</strong><span>{item.message}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {barangayName && <span className="place"><MapPin size={14} /> {barangayName}</span>}
          </div>
        </header>

        <div className={`page${isFeedTab ? '' : ' single'}`}>
          <div>
            {activeTab === 'home' && (
              <Feed mode="all" user={user} token={token} onUnauthorized={handleUnauthorized} barangayName={barangayName} posts={posts} setPosts={setPosts} />
            )}
            {activeTab === 'concerns' && (
              <Feed mode="concerns" user={user} token={token} onUnauthorized={handleUnauthorized} barangayName={barangayName} posts={posts} setPosts={setPosts} />
            )}
            {activeTab === 'official' && (
              <Feed mode="notices" user={user} token={token} onUnauthorized={handleUnauthorized} barangayName={barangayName} posts={posts} setPosts={setPosts} />
            )}
            {activeTab === 'admin' && user.role === 'ADMIN' && (
              <BarangayAdministration token={token} onUnauthorized={handleUnauthorized} />
            )}
            {activeTab === 'moderation' && ['ADMIN', 'OFFICIAL'].includes(user.role) && (
              <ModerationQueue token={token} onUnauthorized={handleUnauthorized} />
            )}
            {activeTab === 'roles' && user.role === 'ADMIN' && (
              <RoleManagement token={token} currentEmail={user.email} onUnauthorized={handleUnauthorized} />
            )}
            {activeTab === 'profile' && (
              <ProfilePage
                token={token}
                onUnauthorized={handleUnauthorized}
                onProfileUpdated={(p) => setUser({ ...user, name: p.name })}
              />
            )}
            {activeTab === 'security' && (
              <ChangePassword
                token={token}
                onUnauthorized={handleUnauthorized}
                onPasswordChanged={(newToken) => setToken(newToken)}
              />
            )}
          </div>

          {isFeedTab && (
            <aside className="rail">
              <section className="panel">
                <h3>{barangayName || 'Your barangay'}</h3>
                <div className="stat-list">
                  <div className="stat-row"><span>Open concerns</span><b>{openConcerns.length}</b></div>
                  {user.role === 'RESIDENT' && (
                    <div className="stat-row"><span>Reported by you</span><b>{myConcerns.length}</b></div>
                  )}
                  <div className="stat-row"><span>Recent posts</span><b>{posts.length}</b></div>
                  <div className="stat-row">
                    <span>Your status</span>
                    <span className="badge badge-resident">{profile.locationVerified ? 'Verified' : user.role === 'ADMIN' ? 'Admin' : 'Self-confirmed'}</span>
                  </div>
                </div>
              </section>
              {activeTab !== 'official' && notices.length > 0 && (
                <section className="panel">
                  <h3>From the barangay hall</h3>
                  {notices.map((n) => (
                    <div className="rail-notice" key={n.id}>
                      {n.title || n.body.slice(0, 60)}
                      <small>{n.noticeType} · {n.author.name}</small>
                    </div>
                  ))}
                  <button className="link-btn" style={{ marginTop: 8 }} onClick={() => setActiveTab('official')}>See all notices</button>
                </section>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
