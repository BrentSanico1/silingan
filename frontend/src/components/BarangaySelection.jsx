import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { styles } from '../styles.js';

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
    <div style={styles.authContainer}>
      <div style={styles.authCard}>
        <div style={styles.headerArea}>
          <h1 style={styles.logoTitle}>Choose your barangay</h1>
          <p style={styles.subTitle}>Select the community you want to join.</p>
        </div>
        {error && <div style={styles.errorBox}>{error}</div>}
        {barangays === null ? <p style={styles.hint}>Loading registered barangays...</p> : barangays.length === 0 ? (
          <div style={styles.infoBox}>No barangays are registered yet. Please contact a system administrator.</div>
        ) : (
          <form onSubmit={submit} style={styles.form}>
            <div style={styles.inputGroup}>
              <label style={styles.label} htmlFor="barangay">Registered barangay</label>
              <select id="barangay" style={styles.input} value={barangayId} onChange={(e) => setBarangayId(e.target.value)}>
                <option value="">Select a barangay</option>
                {barangays.map((barangay) => (
                  <option key={barangay.id} value={barangay.id}>
                    {barangay.name}{barangay.description ? ` — ${barangay.description}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div style={styles.infoBox}>Your location will be verified in the next step before you can access community content.</div>
            <button style={styles.submitBtn} type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Continue'}
            </button>
          </form>
        )}
        <button
          type="button"
          style={{ ...styles.logoutBtn, width: '100%', marginTop: '20px' }}
          onClick={onLogout}
        >
          Log Out
        </button>
      </div>
    </div>
  );
}
