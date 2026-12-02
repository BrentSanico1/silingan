import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiFetch } from '../api.js';

export default function RoleManagement({ token, currentEmail, onUnauthorized }) {
  const [users, setUsers] = useState([]); const [query, setQuery] = useState('');
  const [error, setError] = useState(''); const [saving, setSaving] = useState(null);
  const load = () => apiFetch('/api/admin/users', { token }).then(setUsers)
    .catch((err) => { if (err.status === 401) onUnauthorized(err.message); else setError(err.message || 'Unable to load users.'); });
  useEffect(() => { load(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  const visible = useMemo(() => users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase())), [users, query]);
  const changeRole = async (user, role) => {
    if (role === user.role) return;
    setSaving(user.id); setError('');
    try {
      const updated = await apiFetch(`/api/admin/users/${user.id}/role`, { method: 'PATCH', token, body: { role } });
      setUsers((all) => all.map((item) => item.id === updated.id ? updated : item));
    } catch (err) { if (err.status === 401) onUnauthorized(err.message); else setError(err.message || 'Unable to update the role.'); }
    finally { setSaving(null); }
  };
  return <section className="roles panel">
    <div className="roles-heading"><div><h2>Role management</h2><p>Assign resident, official, or administrator permissions.</p></div><ShieldCheck size={28} /></div>
    <input className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or email" aria-label="Search users" />
    {error && <div className="alert alert-error">{error}</div>}
    <div className="role-list">{visible.map((user) => <div className="role-user" key={user.id}>
      <div><b>{user.name}</b><small>{user.email}{user.barangayName ? ` · ${user.barangayName}` : ''}</small></div>
      <select value={user.role} disabled={saving === user.id || user.email === currentEmail} onChange={(event) => changeRole(user, event.target.value)} aria-label={`Role for ${user.name}`}>
        <option value="RESIDENT">Resident</option><option value="OFFICIAL">Official</option><option value="ADMIN">Admin</option>
      </select>
    </div>)}</div>
    <p className="hint">Your own administrator role cannot be changed from this page.</p>
  </section>;
}
