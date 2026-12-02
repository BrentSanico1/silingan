/* Firebase background-message worker. Configuration is passed by the app only at registration time. */
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');
const params = new URL(self.location.href).searchParams;
firebase.initializeApp({
  apiKey: params.get('apiKey'), authDomain: params.get('authDomain'), projectId: params.get('projectId'),
  messagingSenderId: params.get('messagingSenderId'), appId: params.get('appId')
});
firebase.messaging().onBackgroundMessage(({ notification }) => {
  self.registration.showNotification(notification?.title || 'Silingan', { body: notification?.body || '' });
});
