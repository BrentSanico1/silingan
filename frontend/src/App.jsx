import React, { useState, useEffect } from 'react';
import { styles } from './styles.js';
import { PASSWORD_RULES } from './api.js';
import ForgotPassword from './components/ForgotPassword.jsx';
import ResetPassword from './components/ResetPassword.jsx';
import ProfilePage from './components/ProfilePage.jsx';
import ChangePassword from './components/ChangePassword.jsx';
import BarangaySelection from './components/BarangaySelection.jsx';
import BarangayAdministration from './components/BarangayAdministration.jsx';
import LocationVerification from './components/LocationVerification.jsx';
import { apiFetch } from './api.js';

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
    localStorage.clear();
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

  // A reset link always shows the reset screen, even if someone is signed in on this browser.
  if (authView === 'reset') {
    return (
      <div style={styles.authContainer}>
        <div style={styles.authCard}>
          <div style={styles.headerArea}>
            <h1 style={styles.logoTitle}>Silingan</h1>
            <p style={styles.subTitle}>Barangay Community & Engagement Platform</p>
          </div>
          <ResetPassword token={resetToken} onDone={(msg) => {
            // A successful reset revokes every session, so clear any stale local login.
            if (msg) { handleLogout(); }
            finishReset(msg);
          }} />
        </div>
      </div>
    );
  }

  if (!user && authView === 'forgot') {
    return (
      <div style={styles.authContainer}>
        <div style={styles.authCard}>
          <div style={styles.headerArea}>
            <h1 style={styles.logoTitle}>Silingan</h1>
            <p style={styles.subTitle}>Barangay Community & Engagement Platform</p>
          </div>
          <ForgotPassword onBack={() => { setAuthView('auth'); setNotice(''); }} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={styles.authContainer}>
        <div style={styles.authCard}>
          <div style={styles.headerArea}>
            <h1 style={styles.logoTitle}>Silingan</h1>
            <p style={styles.subTitle}>Barangay Community & Engagement Platform</p>
          </div>

          <div style={styles.switchTabs}>
            <button
              style={{ ...styles.switchBtn, ...(isRegistering ? {} : styles.switchBtnActive) }}
              onClick={() => { setIsRegistering(false); setError(''); setNotice(''); }}
            >
              Sign In
            </button>
            <button
              style={{ ...styles.switchBtn, ...(isRegistering ? styles.switchBtnActive : {}) }}
              onClick={() => { setIsRegistering(true); setError(''); setNotice(''); }}
            >
              Create Account
            </button>
          </div>

          {notice && !error && <div style={styles.successBox}>{notice}</div>}
          {error && <div style={styles.errorBox}>{error}</div>}

          <form onSubmit={handleAuth} style={styles.form} autoComplete="off">
            {isRegistering && (
              <div style={styles.inputGroup}>
                <label style={styles.label}>Full Name</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="e.g. Juan dela Cruz"
                  value={form.name}
                  autoComplete="off"
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
            )}

            <div style={styles.inputGroup}>
              <label style={styles.label}>Email Address</label>
              <input
                style={styles.input}
                type="email"
                placeholder="juan@example.com"
                value={form.email}
                autoComplete="new-password"
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Password</label>
              <input
                style={styles.input}
                type="password"
                placeholder="Enter password"
                value={form.password}
                autoComplete="new-password"
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              {isRegistering ? (
                <span style={styles.hint}>{PASSWORD_RULES}</span>
              ) : (
                <button
                  type="button"
                  style={styles.linkBtn}
                  onClick={() => { setAuthView('forgot'); setError(''); setNotice(''); }}
                >
                  Forgot password?
                </button>
              )}
            </div>

            {isRegistering && (
              <div style={styles.inputGroup}>
                <label style={styles.label}>Role (SRS Matrix)</label>
                <select
                  style={styles.input}
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="RESIDENT">Resident</option>
                  <option value="OFFICIAL">Barangay Official</option>
                  <option value="ADMIN">System Administrator</option>
                </select>
              </div>
            )}

            <button style={styles.submitBtn} type="submit" disabled={loading}>
              {loading ? 'Processing...' : (isRegistering ? 'Register Account' : 'Sign In')}
            </button>
          </form>

          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '18px 0', color: '#94a3b8', fontSize: '13px' }}>
              <span style={{ height: '1px', background: '#e2e8f0', flex: 1 }} />
              or
              <span style={{ height: '1px', background: '#e2e8f0', flex: 1 }} />
            </div>
            <a
              href="http://localhost:8080/oauth2/authorization/google"
              style={{ display: 'block', boxSizing: 'border-box', width: '100%', padding: '11px 16px', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#1e293b', background: '#fff', textAlign: 'center', textDecoration: 'none', fontWeight: 600 }}
            >
              {isRegistering ? 'Sign up with Google' : 'Sign in with Google'}
            </a>
            {isRegistering && (
              <p style={{ ...styles.hint, textAlign: 'center', marginTop: '8px' }}>
                New Google accounts are created as residents.
              </p>
            )}
          </>

          <div style={styles.mockHint}>
            <strong>Default SRS Roles to test:</strong>
            <p>• <b>Resident:</b> View feed, report concerns, comment</p>
            <p>• <b>Official:</b> Official notices, resolve concerns</p>
            <p>• <b>Admin:</b> Manage barangays, boundaries, users</p>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    if (profileError) {
      return (
        <div style={styles.authContainer}>
          <div style={styles.authCard}>
            <div style={styles.headerArea}>
              <h1 style={styles.logoTitle}>Unable to load your account</h1>
              <p style={styles.subTitle}>The server could not retrieve your profile.</p>
            </div>
            <div style={styles.errorBox}>{profileError}</div>
            <button style={styles.submitBtn} onClick={() => setProfileReload((count) => count + 1)}>Try Again</button>
            <button style={{ ...styles.logoutBtn, width: '100%', marginTop: '14px' }} onClick={handleLogout}>Log Out</button>
          </div>
        </div>
      );
    }
    return <div style={styles.authContainer}><p style={styles.hint}>Loading your account...</p></div>;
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

  return (
    <div style={styles.appLayout}>
      <header style={styles.navbar}>
        <div style={styles.navLeft}>
          <span style={styles.brandBadge}>Silingan</span>
          <span style={styles.brandTitle}>Barangay Platform</span>
        </div>
        <div style={styles.navRight}>
          <div
            style={{ ...styles.userProfilePill, cursor: 'pointer' }}
            onClick={() => setActiveTab('profile')}
            title="View my profile"
          >
            <span style={styles.userNameText}>{user.name}</span>
            <span style={{
              ...styles.roleTag,
              backgroundColor: user.role === 'ADMIN' ? '#dc2626' : user.role === 'OFFICIAL' ? '#2563eb' : '#16a34a'
            }}>
              {user.role}
            </span>
          </div>
          <button style={styles.logoutBtn} onClick={handleLogout}>Log Out</button>
        </div>
      </header>

      <div style={styles.mainWrapper}>
        <aside style={styles.sidebar}>
          <div style={styles.sidebarHeader}>Navigation</div>
          <nav style={styles.sideNav}>
            <button
              style={{ ...styles.navItem, ...(activeTab === 'home' ? styles.navItemActive : {}) }}
              onClick={() => setActiveTab('home')}
            >
              Dashboard Overview
            </button>
            <button
              style={{ ...styles.navItem, ...(activeTab === 'feed' ? styles.navItemActive : {}) }}
              onClick={() => setActiveTab('feed')}
            >
              Community Feed
            </button>
            <button
              style={{ ...styles.navItem, ...(activeTab === 'concerns' ? styles.navItemActive : {}) }}
              onClick={() => setActiveTab('concerns')}
            >
              Concerns & Reports
            </button>
            {user.role === 'OFFICIAL' && (
              <button
                style={{ ...styles.navItem, ...(activeTab === 'official' ? styles.navItemActive : {}) }}
                onClick={() => setActiveTab('official')}
              >
                Official Notices
              </button>
            )}
            {user.role === 'ADMIN' && (
              <button
                style={{ ...styles.navItem, ...(activeTab === 'admin' ? styles.navItemActive : {}) }}
                onClick={() => setActiveTab('admin')}
              >
                System Administration
              </button>
            )}
          </nav>
          <div style={{ ...styles.sidebarHeader, marginTop: '24px' }}>Account</div>
          <nav style={styles.sideNav}>
            <button
              style={{ ...styles.navItem, ...(activeTab === 'profile' ? styles.navItemActive : {}) }}
              onClick={() => setActiveTab('profile')}
            >
              My Profile
            </button>
            <button
              style={{ ...styles.navItem, ...(activeTab === 'security' ? styles.navItemActive : {}) }}
              onClick={() => setActiveTab('security')}
            >
              Change Password
            </button>
          </nav>
        </aside>

        <main style={styles.content}>
          {activeTab === 'home' && (
            <div>
              <div style={styles.welcomeBanner}>
                <h2 style={{ fontSize: '24px', fontWeight: 'bold' }}>Welcome back, {user.name}!</h2>
                <p style={{ color: '#4b5563', marginTop: '4px' }}>
                  Logged in as <b>{user.role}</b> ({user.email}). Here is your role-specific dashboard based on the approved SRS.
                </p>
              </div>

              <div style={styles.statsGrid}>
                {user.role === 'RESIDENT' && (
                  <>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Barangay Membership</div>
                      <div style={styles.statVal}>Verified Resident</div>
                      <span style={styles.verifiedBadge}>✓ Location Verified</span>
                    </div>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>My Submitted Concerns</div>
                      <div style={styles.statVal}>2 Active</div>
                      <span style={{ fontSize: '13px', color: '#f59e0b' }}>1 In Progress</span>
                    </div>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Barangay Announcements</div>
                      <div style={styles.statVal}>3 New</div>
                      <span style={{ fontSize: '13px', color: '#2563eb' }}>Updated today</span>
                    </div>
                  </>
                )}

                {user.role === 'OFFICIAL' && (
                  <>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Active Concerns</div>
                      <div style={styles.statVal}>8 Pending</div>
                      <span style={{ fontSize: '13px', color: '#ef4444' }}>Requires review</span>
                    </div>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Official Announcements</div>
                      <div style={styles.statVal}>12 Published</div>
                      <span style={{ fontSize: '13px', color: '#16a34a' }}>Reaching all residents</span>
                    </div>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Moderation Queue</div>
                      <div style={styles.statVal}>1 Flagged Post</div>
                      <span style={{ fontSize: '13px', color: '#d97706' }}>Needs resolution</span>
                    </div>
                  </>
                )}

                {user.role === 'ADMIN' && (
                  <>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Registered Barangays</div>
                      <div style={styles.statVal}>6 Active</div>
                      <span style={{ fontSize: '13px', color: '#16a34a' }}>All boundaries defined</span>
                    </div>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>Total Platform Users</div>
                      <div style={styles.statVal}>1,248</div>
                      <span style={{ fontSize: '13px', color: '#2563eb' }}>Across registered barangays</span>
                    </div>
                    <div style={styles.statCard}>
                      <div style={styles.statLabel}>System Health</div>
                      <div style={styles.statVal}>Optimal</div>
                      <span style={{ fontSize: '13px', color: '#16a34a' }}>PostgreSQL & OAuth OK</span>
                    </div>
                  </>
                )}
              </div>

              <div style={styles.roleDetailBox}>
                <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>
                  {user.role === 'ADMIN' && 'System Administrator Privileges'}
                  {user.role === 'OFFICIAL' && 'Barangay Official Capabilities'}
                  {user.role === 'RESIDENT' && 'Resident Access & Feed'}
                </h3>
                <p style={{ color: '#4b5563', lineHeight: '1.6' }}>
                  {user.role === 'ADMIN' && 'You have platform-wide access to manage barangay polygons, verify official accounts, review flagged content across all jurisdictions, and monitor system metrics.'}
                  {user.role === 'OFFICIAL' && 'You have authority to publish verified official announcements, manage resident concern tickets, assign status updates (Acknowledged, In Progress, Resolved), and moderate content.'}
                  {user.role === 'RESIDENT' && 'You can access the hyper-local community feed, create posts in categories (Announcements, Recommendations, Concerns, General), pin issues with photos on the barangay map, and comment/react.'}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'feed' && (
            <div style={styles.roleDetailBox}>
              <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '12px' }}>Community Feed (Chronological)</h3>
              <p style={{ color: '#6b7280', marginBottom: '16px' }}>Posts visible only to verified members of your registered barangay.</p>
              <div style={styles.samplePost}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <b>Barangay Health Center</b>
                  <span style={styles.officialPill}>Official</span>
                </div>
                <p>Free Rabies Vaccination drive scheduled this Saturday 8:00 AM at the Barangay Covered Court. Bring your pets!</p>
              </div>
              <div style={styles.samplePost}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <b>Maria Santos</b>
                  <span style={styles.residentPill}>Resident</span>
                </div>
                <p>Recommendation: Does anyone know a reliable electrician nearby? Streetlight on 3rd corner flickers frequently.</p>
              </div>
            </div>
          )}

          {activeTab === 'concerns' && (
            <div style={styles.roleDetailBox}>
              <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '12px' }}>Concern Reporting & Tracking</h3>
              <p style={{ color: '#6b7280', marginBottom: '16px' }}>Track the lifecycle: <b>SUBMITTED → ACKNOWLEDGED → IN_PROGRESS → RESOLVED</b></p>
              <div style={styles.samplePost}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <b>Pothole along Acacia Street</b>
                  <span style={{ fontSize: '12px', padding: '2px 8px', background: '#fef3c7', color: '#b45309', borderRadius: '12px', fontWeight: 'bold' }}>IN_PROGRESS</span>
                </div>
                <p style={{ fontSize: '14px', color: '#4b5563' }}>Reported with map pin & photo. Official remark: "Assigned to road maintenance crew."</p>
              </div>
            </div>
          )}

          {activeTab === 'official' && user.role === 'OFFICIAL' && (
            <div style={styles.roleDetailBox}>
              <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '12px' }}>Official Announcement Board</h3>
              <p style={{ color: '#6b7280', marginBottom: '16px' }}>Create official notices: Meeting, Relief Distribution, Health Campaign, or Emergency Alert.</p>
              <button style={{ ...styles.submitBtn, width: 'auto', padding: '8px 16px' }}>+ Publish New Official Announcement</button>
            </div>
          )}

          {activeTab === 'admin' && user.role === 'ADMIN' && (
            <BarangayAdministration token={token} onUnauthorized={handleUnauthorized} />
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
        </main>
      </div>
    </div>
  );
}
