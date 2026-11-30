import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { Alert, AuthShell } from '../ui.jsx';

/** First-login onboarding for FR-002. Location verification is intentionally a later step. */
export default function BarangaySelection({ token, onSelected, onUnauthorized, onLogout }) {
  const [barangays, setBarangays] = useState(null);
  const [barangayId, setBarangayId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // React development mode can start this effect twice. Ignore the first
    // request's result after its cleanup so an older failure cannot overwrite
    // a newer successful empty-list response.
    let active = true;
    apiFetch('/api/barangays', { token })
      .then((data) => {
        if (!active) return;
        setBarangays(data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) onUnauthorized(err.message);
        else setError(err.message);
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!barangayId) {
      setError('Please choose a barangay to continue.');
      return;
    }
    setSaving(true);
    try {
      const profile = await apiFetch('/api/users/me/barangay', {
        method: 'PUT', token, body: { barangayId: Number(barangayId) }
      });
      onSelected(profile);
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthShell title="Choose your barangay" lede="Step 1 of 2 — pick the community you live in.">
      <Alert kind="error">{error}</Alert>
      {barangays === null ? <p className="hint">Loading registered barangays…</p> : barangays.length === 0 ? (
        <Alert kind="info">No barangays are registered yet. Please contact a system administrator.</Alert>
      ) : (
        <form onSubmit={submit} className="form">
          <div className="field">
            <label className="field-label" htmlFor="barangay">Registered barangay</label>
            <select id="barangay" className="input" value={barangayId} onChange={(e) => setBarangayId(e.target.value)}>
              <option value="">Select a barangay</option>
              {barangays.map((barangay) => (
                <option key={barangay.id} value={barangay.id}>
                  {barangay.name}{barangay.description ? ` — ${barangay.description}` : ''}
                </option>
              ))}
            </select>
            <span className="hint">Next, we'll check your location before you can see the feed.</span>
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Continue'}
          </button>
        </form>
      )}
      <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 12 }} onClick={onLogout}>
        Log out
      </button>
    </AuthShell>
  );
}
