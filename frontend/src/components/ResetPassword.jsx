import React, { useEffect, useState } from 'react';
import { apiFetch, checkPassword, PASSWORD_RULES } from '../api.js';
import { Alert } from '../ui.jsx';
import Field from './Field.jsx';

// Step 2 of password recovery: opened from the emailed link /reset-password?token=...
export default function ResetPassword({ token, onDone }) {
  const [status, setStatus] = useState('checking'); // checking | valid | invalid
  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      setError('This reset link is missing its token. Please request a new one.');
      return;
    }
    apiFetch(`/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`)
      .then(() => setStatus('valid'))
      .catch((err) => {
        setStatus('invalid');
        setError(err.message);
      });
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const next = {};
    const pwError = checkPassword(form.newPassword);
    if (pwError) next.newPassword = pwError;
    if (form.newPassword !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword: form.newPassword, confirmPassword: form.confirmPassword }
      });
      onDone(data.message);
    } catch (err) {
      setError(err.message);
      setErrors(err.fieldErrors || {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 style={{ fontSize: 28, marginBottom: 6 }}>Set a new password</h1>
      <p style={{ color: 'var(--ink-2)', marginBottom: 24 }}>Choose something you haven't used here before.</p>
      {status === 'checking' && <Alert kind="info">Checking your reset link…</Alert>}
      <Alert kind="error">{error}</Alert>

      {status === 'valid' && (
        <form onSubmit={submit} className="form" noValidate>
          <Field
            label="New password"
            name="reset-new"
            type="password"
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            autoComplete="new-password"
            error={errors.newPassword}
            hint={PASSWORD_RULES}
          />
          <Field
            label="Confirm new password"
            name="reset-confirm"
            type="password"
            value={form.confirmPassword}
            onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            autoComplete="new-password"
            error={errors.confirmPassword}
          />
          <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Reset password'}
          </button>
        </form>
      )}

      <button type="button" className="link-btn" style={{ marginTop: 16 }} onClick={() => onDone('')}>
        ← Back to sign in
      </button>
    </>
  );
}
