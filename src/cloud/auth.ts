import { isNativeApp } from '../lib/alerts';
import { getFirebase } from './firebase';

export interface CloudUser {
  uid: string;
  email: string | null;
  name: string | null;
}

/** Inicia sesión con Google: popup en el navegador/PWA, selector nativo en la APK. */
export async function signInWithGoogle(): Promise<void> {
  const { auth, authMod } = await getFirebase();
  if (isNativeApp) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error('Google no devolvió credenciales.');
    await authMod.signInWithCredential(auth, authMod.GoogleAuthProvider.credential(idToken));
  } else {
    await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
  }
}

export async function signOutCloud(): Promise<void> {
  const { auth } = await getFirebase();
  await auth.signOut();
  if (isNativeApp) {
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
    await FirebaseAuthentication.signOut().catch(() => undefined);
  }
}

/** Avisa de cada cambio de sesión. Devuelve la función para dejar de escuchar. */
export async function watchUser(cb: (u: CloudUser | null) => void): Promise<() => void> {
  const { auth, authMod } = await getFirebase();
  return authMod.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, name: u.displayName } : null));
}

/** La persona cerró la ventana de Google: no es un error que haya que mostrar. */
export function isSignInCancelled(e: unknown): boolean {
  const msg = String((e as { code?: string; message?: string })?.code ?? '') + String((e as Error)?.message ?? '');
  return /popup-closed|cancelled|canceled|user-cancel|12501/i.test(msg);
}
