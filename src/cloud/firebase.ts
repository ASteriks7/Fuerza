import { isNativeApp } from '../lib/alerts';
import { firebaseConfig } from './config';

// Firebase se carga bajo demanda: si la nube está apagada, no se descarga ni se ejecuta nada.
async function init() {
  const [{ initializeApp }, authMod, fsMod] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const app = initializeApp(firebaseConfig);
  // En la APK el popup de Google no existe; basta con IndexedDB para recordar la sesión.
  const auth = isNativeApp
    ? authMod.initializeAuth(app, { persistence: authMod.indexedDBLocalPersistence })
    : authMod.getAuth(app);
  const db = fsMod.getFirestore(app);
  return { auth, db, authMod, fsMod };
}

let cached: ReturnType<typeof init> | undefined;
export function getFirebase() {
  cached ??= init();
  return cached;
}
