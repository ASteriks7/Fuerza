// Configuración de Firebase. Los valores llegan por variables de entorno en la compilación
// (ver docs/NUBE.md). Son identificadores públicos del proyecto, no secretos: la seguridad
// real la dan el inicio de sesión y las reglas de Firestore (firestore.rules).
const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
};

/** true si esta compilación trae Firebase configurado. Si no, la app funciona 100 % local. */
export const cloudConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId,
);
