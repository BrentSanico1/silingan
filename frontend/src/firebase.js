import { initializeApp } from 'firebase/app';
import { getMessaging, getToken } from 'firebase/messaging';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const configured = Object.values(config).every(Boolean) && Boolean(vapidKey);

/** Requests notification permission and returns a real browser FCM token when Firebase is configured. */
export async function requestFcmToken() {
  if (!configured || !('serviceWorker' in navigator) || !('Notification' in window)) return null;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;
  const url = new URL('/firebase-messaging-sw.js', window.location.origin);
  Object.entries({ ...config, vapidKey }).forEach(([key, value]) => url.searchParams.set(key, value));
  const registration = await navigator.serviceWorker.register(url);
  const messaging = getMessaging(initializeApp(config));
  return getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
}
