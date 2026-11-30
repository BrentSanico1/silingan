import React, { useState } from 'react';
import { apiFetch } from '../api.js';
import { Alert } from '../ui.jsx';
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
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Register a barangay</h2>
          <p className="hint">Add a barangay and its GeoJSON Polygon boundary for location verification.</p>
        </div>
      </div>
      <Alert kind="success">{message}</Alert>
      <Alert kind="error">{error}</Alert>
      <form onSubmit={save} className="form" noValidate>
        <Field label="Barangay name" name="barangay-name" placeholder="e.g. Barangay Lahug" value={form.name}
               error={fieldErrors.name} onChange={(event) => update('name', event.target.value)} />
        <Field label="Description (optional)" name="barangay-description" placeholder="e.g. Cebu City"
               value={form.description} error={fieldErrors.description}
               onChange={(event) => update('description', event.target.value)} />
        <Field label="GeoJSON Polygon boundary" name="barangay-boundary" as="textarea" value={form.boundaryGeoJson}
               placeholder={SAMPLE_BOUNDARY} error={fieldErrors.boundaryGeoJson}
               style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 13, minHeight: 160 }}
               hint="Coordinates use [longitude, latitude]. The first and last coordinate must match."
               onChange={(event) => update('boundaryGeoJson', event.target.value)} />
        <div className="btn-row">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Registering…' : 'Register barangay'}
          </button>
        </div>
      </form>
    </section>
  );
}
