import React, { useState } from 'react';
import { apiFetch } from '../api.js';
import { styles } from '../styles.js';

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
    <div style={styles.authContainer}>
      <div style={styles.authCard}>
        <div style={styles.headerArea}>
          <h1 style={styles.logoTitle}>Verify your location</h1>
          <p style={styles.subTitle}>Confirm that you are within {barangayName}.</p>
        </div>
        {error && <div style={styles.errorBox}>{error}</div>}
        <div style={styles.infoBox}>
          Your browser will ask for your current location. Silingan compares it with the registered barangay boundary.
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <button style={{ ...styles.submitBtn, width: 'fit-content', marginTop: 0 }} type="button" onClick={verify} disabled={verifying}>
            {verifying ? 'Checking location...' : 'Use My Current Location'}
          </button>
          <button
            type="button"
            style={{ ...styles.logoutBtn, width: 'fit-content' }}
            onClick={chooseAnotherBarangay}
            disabled={verifying}
          >
            Choose a Different Barangay
          </button>
        </div>
        {needsConfirmation && (
          <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', color: '#374151' }}>
              <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
              <span>I confirm that I am a resident of {barangayName}.</span>
            </label>
            <button
              style={{ ...styles.submitBtn, backgroundColor: '#475569', marginTop: '12px', width: 'fit-content' }}
              type="button"
              onClick={confirmResidency}
              disabled={!confirmed || verifying}
            >
              Confirm My Barangay
            </button>
          </div>
        )}
        <button type="button" style={{ ...styles.logoutBtn, width: '100%', marginTop: '20px' }} onClick={onLogout}>
          Log Out
        </button>
      </div>
    </div>
  );
}
