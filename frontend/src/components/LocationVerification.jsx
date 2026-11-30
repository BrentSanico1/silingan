import React, { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { apiFetch } from '../api.js';
import { Alert, AuthShell } from '../ui.jsx';

function getDevicePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser does not support location services.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0
    });
  });
}

function locationErrorMessage(error) {
  if (error?.code === 1) return 'Location permission was denied. Allow location access in your browser, then try again.';
  if (error?.code === 2) return 'Your device location could not be determined. Check that location services are enabled.';
  if (error?.code === 3) return 'Finding your location took too long. Please try again.';
  return error?.message || 'Unable to verify your location.';
}

/** FR-003: gets browser coordinates and delegates the boundary comparison to the backend. */
export default function LocationVerification({ token, barangayName, onVerified, onChooseBarangay, onUnauthorized, onLogout }) {
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const verify = async () => {
    setError('');
    setNeedsConfirmation(false);
    setVerifying(true);
    try {
      const position = await getDevicePosition();
      const profile = await apiFetch('/api/users/me/location-verification', {
        method: 'PUT',
        token,
        body: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        }
      });
      if (profile.locationVerified) {
        onVerified(profile);
      } else {
        setError('Your device location appears to be outside the registered boundary. GPS can be inaccurate, so you may confirm your residency below if this is your barangay.');
        setNeedsConfirmation(true);
      }
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else {
        setError(locationErrorMessage(err));
        setNeedsConfirmation(true);
      }
    } finally {
      setVerifying(false);
    }
  };

  const confirmResidency = async () => {
    setError('');
    setVerifying(true);
    try {
      const profile = await apiFetch('/api/users/me/location-confirmation', {
        method: 'PUT', token, body: { confirmed: true }
      });
      onVerified(profile);
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const chooseAnotherBarangay = async () => {
    setError('');
    setVerifying(true);
    try {
      const profile = await apiFetch('/api/users/me/barangay', { method: 'DELETE', token });
      onChooseBarangay(profile);
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <AuthShell title="Verify your location" lede={`Step 2 of 2 — make sure you're within ${barangayName}.`}>
      <Alert kind="error">{error}</Alert>
      <p className="hint" style={{ marginBottom: 18, fontSize: 13 }}>
        Your browser will ask to share your current location. We only compare it with the barangay boundary — it isn't posted anywhere.
      </p>
      <div className="form" style={{ gap: 10 }}>
        <button className="btn btn-primary btn-block" type="button" onClick={verify} disabled={verifying}>
          <LocateFixed size={16} /> {verifying ? 'Checking location…' : 'Use my current location'}
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={chooseAnotherBarangay} disabled={verifying}>
          Choose a different barangay
        </button>
      </div>

      {needsConfirmation && (
        <div className="panel" style={{ marginTop: 18, background: 'var(--surface-2)' }}>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14 }}>
            <input type="checkbox" style={{ marginTop: 4 }} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            <span>I confirm that I am a resident of {barangayName}.</span>
          </label>
          <button
            className="btn btn-muted btn-block"
            style={{ marginTop: 12 }}
            type="button"
            onClick={confirmResidency}
            disabled={!confirmed || verifying}
          >
            Confirm my barangay
          </button>
        </div>
      )}

      <button type="button" className="link-btn" style={{ marginTop: 20 }} onClick={onLogout}>
        Log out
      </button>
    </AuthShell>
  );
}
