import React, { useState } from 'react';
import { apiFetch } from '../api.js';
import { Alert } from '../ui.jsx';
import Field from './Field.jsx';

// Step 1 of password recovery: ask for the account email and send a reset link.
export default function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/forgot-password', { method: 'POST', body: { email: email.trim() } });
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 style={{ fontSize: 28, marginBottom: 6 }}>Forgot your password?</h1>
      <p style={{ color: 'var(--ink-2)', marginBottom: 24 }}>
        Enter your account's email and we'll send you a link to set a new one.
      </p>

      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{message}</Alert>

      <form onSubmit={submit} className="form" noValidate>
        <Field
          label="Email"
          name="forgot-email"
          type="email"
          placeholder="juan@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
        <button type="button" className="link-btn" onClick={onBack}>
          ← Back to sign in
        </button>
      </form>
    </>
  );
}
