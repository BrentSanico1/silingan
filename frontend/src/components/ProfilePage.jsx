import React, { useEffect, useState } from 'react';
import { Pencil, MapPin } from 'lucide-react';
import { apiFetch } from '../api.js';
import { Alert, Avatar, ROLE_LABEL, ROLE_BADGE } from '../ui.jsx';
import Field from './Field.jsx';

const EMPTY = { name: '', contactNumber: '', address: '', bio: '' };

function validate(form) {
  const e = {};
  const name = form.name.trim();
  if (!name) e.name = 'Full name is required.';
  else if (name.length < 2 || name.length > 100) e.name = 'Full name must be 2 to 100 characters.';
  else if (!/^[\p{L} .'-]+$/u.test(name)) e.name = 'Full name may only contain letters, spaces, periods, apostrophes, and hyphens.';
  const phone = form.contactNumber.replace(/[\s-]/g, '');
  if (phone && !/^(\+639|09)\d{9}$/.test(phone)) e.contactNumber = 'Contact number must be a valid PH mobile number (09XXXXXXXXX or +639XXXXXXXXX).';
  if (form.address.length > 255) e.address = 'Address must be at most 255 characters.';
  if (/[<>]/.test(form.address)) e.address = 'Address must not contain < or > characters.';
  if (form.bio.length > 500) e.bio = 'Bio must be at most 500 characters.';
  if (/[<>]/.test(form.bio)) e.bio = 'Bio must not contain < or > characters.';
  return e;
}

// View and edit the signed-in user's own profile (GET/PUT /api/users/me).
export default function ProfilePage({ token, onProfileUpdated, onUnauthorized }) {
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const handleError = (err) => {
    if (err.status === 401) return onUnauthorized(err.message);
    setError(err.message);
    setErrors(err.fieldErrors || {});
  };

  useEffect(() => {
    apiFetch('/api/users/me', { token }).then(setProfile).catch(handleError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const startEdit = () => {
    setForm({
      name: profile.name || '',
      contactNumber: profile.contactNumber || '',
      address: profile.address || '',
      bio: profile.bio || ''
    });
    setErrors({});
    setError('');
    setMessage('');
    setEditing(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    try {
      const updated = await apiFetch('/api/users/me', { method: 'PUT', token, body: form });
      setProfile(updated);
      setEditing(false);
      setMessage('Profile updated.');
      onProfileUpdated(updated);
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <section className="panel">
        {error ? <Alert kind="error">{error}</Alert> : <p className="hint">Loading profile…</p>}
      </section>
    );
  }

  return (
    <section className="panel profile-card">
      <div className="profile-cover" />
      <div className="profile-id">
        <Avatar name={profile.name} size="lg" />
        <div className="names">
          <h2>{profile.name}</h2>
          <p>
            <span className={`badge ${ROLE_BADGE[profile.role] || ''}`} style={{ marginRight: 8 }}>{ROLE_LABEL[profile.role] || profile.role}</span>
            {profile.barangayName && <><MapPin size={13} style={{ verticalAlign: '-2px' }} /> {profile.barangayName}</>}
          </p>
        </div>
        {!editing && (
          <button className="btn btn-ghost btn-sm" onClick={startEdit} style={{ marginBottom: 4 }}>
            <Pencil size={14} /> Edit profile
          </button>
        )}
      </div>

      <div className="profile-body">
        <Alert kind="success">{message}</Alert>
        <Alert kind="error">{error}</Alert>

        {!editing ? (
          <>
            <p className="profile-bio">{profile.bio || <span className="hint">No bio yet. Tell your neighbors a little about yourself.</span>}</p>
            <dl className="facts">
              <dt>Email</dt><dd>{profile.email}</dd>
              <dt>Contact number</dt><dd>{profile.contactNumber || '—'}</dd>
              <dt>Address</dt><dd>{profile.address || '—'}</dd>
              <dt>Barangay</dt><dd>{profile.barangayName || 'Not yet verified'}</dd>
              <dt>Last updated</dt><dd>{profile.updatedAt ? new Date(profile.updatedAt).toLocaleString() : '—'}</dd>
            </dl>
            <p className="hint" style={{ marginTop: 18 }}>Only you can see your email, contact number, and address.</p>
          </>
        ) : (
          <form onSubmit={save} className="form" style={{ maxWidth: 520 }} noValidate>
            <Field label="Full name" name="profile-name" value={form.name} error={errors.name}
                   onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Field label="Email" name="profile-email" value={profile.email} disabled
                   hint="Email is your login and can't be changed here." />
            <Field label="Contact number" name="profile-contact" placeholder="09XXXXXXXXX" value={form.contactNumber}
                   error={errors.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} />
            <Field label="Address" name="profile-address" placeholder="Purok / Street, Barangay" value={form.address}
                   error={errors.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Field label={`Bio (${form.bio.length}/500)`} name="profile-bio" as="textarea" value={form.bio}
                   error={errors.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            <div className="btn-row">
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => { setEditing(false); setError(''); }}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
