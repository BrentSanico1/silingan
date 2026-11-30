import React, { useState } from 'react';
import { apiFetch } from '../api.js';
import { styles } from '../styles.js';
import Field from './Field.jsx';

const SAMPLE_BOUNDARY = '{\n  "type": "Polygon",\n  "coordinates": [\n    [[123.9000, 10.3200], [123.9100, 10.3200], [123.9100, 10.3300], [123.9000, 10.3200]]\n  ]\n}';
const EMPTY = { name: '', description: '', boundaryGeoJson: '' };

/** Administrator form for FR-053. The stored boundary is used by later location checks. */
export default function BarangayAdministration({ token, onUnauthorized }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (field, value) => setForm({ ...form, [field]: value });

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setMessage('');
    setSaving(true);
    try {
      const barangay = await apiFetch('/api/admin/barangays', { method: 'POST', token, body: form });
      setForm(EMPTY);
      setMessage(`${barangay.name} is now available for new users to select.`);
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else {
        setError(err.message);
        setFieldErrors(err.fieldErrors || {});
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={styles.roleDetailBox}>
      <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '6px' }}>Register a barangay</h3>
      <p style={{ ...styles.hint, marginBottom: '18px' }}>Add a barangay and its GeoJSON Polygon boundary for location verification.</p>
      {message && <div style={styles.successBox}>{message}</div>}
      {error && <div style={styles.errorBox}>{error}</div>}
      <form onSubmit={save} style={{ ...styles.form, maxWidth: '680px' }} noValidate>
        <Field label="Barangay name" name="barangay-name" placeholder="e.g. Barangay Lahug" value={form.name}
               error={fieldErrors.name} onChange={(event) => update('name', event.target.value)} />
        <Field label="Description (optional)" name="barangay-description" placeholder="e.g. Cebu City"
               value={form.description} error={fieldErrors.description}
               onChange={(event) => update('description', event.target.value)} />
        <Field label="GeoJSON Polygon boundary" name="barangay-boundary" as="textarea" value={form.boundaryGeoJson}
               placeholder={SAMPLE_BOUNDARY} error={fieldErrors.boundaryGeoJson}
               hint="Coordinates use [longitude, latitude]. The first and last coordinate must match."
               onChange={(event) => update('boundaryGeoJson', event.target.value)} />
        <button style={{ ...styles.submitBtn, width: 'fit-content', padding: '10px 18px' }} type="submit" disabled={saving}>
          {saving ? 'Registering...' : 'Register Barangay'}
        </button>
      </form>
    </div>
  );
}
