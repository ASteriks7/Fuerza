import Dexie from 'dexie';
import { db } from '../db/schema';
import { exportBackup, importBackup, parseBackup } from '../db/backup';
import { runSync, type LocalData, type SyncResult } from './engine';
import { cloudConfigured } from './config';
import { isSignInCancelled, signInWithGoogle, signOutCloud, watchUser } from './auth';
import { firestoreStore } from './firestoreStore';
import { useCloud } from './state';

// Controlador de la sincronización automática. Piezas:
//  - Cada cambio en la base local marca “pendiente” y programa una subida (con espera).
//  - Al abrir la app, al recuperar internet y al volver a primer plano se revisa la nube.
//  - Si los dos lados cambiaron, no se pisa nada: se muestra un conflicto y decide la persona.

const UPLOAD_DELAY_MS = 30_000;

const local: LocalData = {
  async exportJson() {
    // Las fotos se quedan en el dispositivo (pesan demasiado para la nube).
    const b = await exportBackup({ photos: false });
    return { json: JSON.stringify(b), workouts: b.tables.workouts.length };
  },
  async importJson(json) {
    applyingRemote = true;
    try {
      await importBackup(parseBackup(json));
    } finally {
      // Dexie avisa de los cambios un instante después; se ignora esa ráfaga.
      setTimeout(() => (applyingRemote = false), 1000);
    }
  },
  async isEmpty() {
    const [w, r, g] = await Promise.all([db.workouts.count(), db.routines.count(), db.goals.count()]);
    return w + r + g === 0;
  },
};

let started = false;
let applyingRemote = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let unwatch: (() => void) | undefined;

const get = () => useCloud.getState();

export function initCloud() {
  if (started) return;
  started = true;
  if (!cloudConfigured) {
    get().setStatus('unconfigured');
    return;
  }
  Dexie.on('storagemutated', (parts) => {
    if (applyingRemote || !get().p.enabled) return;
    const prefix = `idb://${db.name}/`;
    if (!Object.keys(parts).some((k) => k.startsWith(prefix))) return;
    get().patch({ dirtyAt: Date.now() });
    schedule(UPLOAD_DELAY_MS);
  });
  window.addEventListener('online', () => schedule(1000));
  document.addEventListener('visibilitychange', () => {
    // Al salir de la app se intenta subir lo pendiente de inmediato.
    if (document.visibilityState === 'hidden' && get().p.dirtyAt != null) schedule(0);
    else if (document.visibilityState === 'visible') schedule(1000);
  });
  if (get().p.enabled) void attachAuth();
  else get().setStatus('off');
}

async function attachAuth() {
  if (unwatch) return;
  get().setStatus('signin');
  unwatch = await watchUser((user) => {
    get().setUser(user);
    if (!get().p.enabled) return;
    if (user) schedule(500);
    else get().setStatus('signin', 'Inicia sesión con Google para sincronizar.');
  });
}

function schedule(ms: number) {
  if (!get().p.enabled) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), ms);
}

/** Enciende o apaga la sincronización. Al encender pide iniciar sesión con Google si hace falta. */
export async function setCloudEnabled(on: boolean): Promise<void> {
  if (!cloudConfigured) return;
  if (!on) {
    clearTimeout(timer);
    get().patch({ enabled: false });
    get().setStatus('off');
    return;
  }
  get().patch({ enabled: true });
  try {
    await attachAuth();
    if (!get().user) await signInWithGoogle();
  } catch (e) {
    get().patch({ enabled: false });
    get().setStatus('off', isSignInCancelled(e) ? undefined : `No se pudo iniciar sesión: ${(e as Error).message}`);
  }
}

export async function signOutAndDisable(): Promise<void> {
  clearTimeout(timer);
  get().patch({ enabled: false });
  unwatch?.();
  unwatch = undefined;
  await signOutCloud().catch(() => undefined);
  get().setUser(null);
  get().setConflict(undefined);
  get().setStatus('off');
}

/**
 * Sincroniza ahora. `force`: 'upload' = la nube pasa a ser una copia de este dispositivo;
 * 'download' = este dispositivo pasa a ser una copia de la nube (reemplaza los datos locales).
 */
export function syncNow(force?: 'upload' | 'download'): Promise<void> {
  if (running) return running;
  running = doSync(force).finally(() => {
    running = null;
  });
  return running;
}

async function doSync(force?: 'upload' | 'download') {
  const s = get();
  if (!s.p.enabled || !s.user) return;
  if (!navigator.onLine) {
    s.setStatus('offline');
    return;
  }
  s.setStatus('syncing');
  const startedAt = Date.now();
  try {
    const res = await runSync(
      firestoreStore(s.user.uid),
      local,
      { lastSyncedRev: s.p.lastSyncedRev, dirtyAt: s.p.dirtyAt },
      s.p.deviceId,
      force,
    );
    apply(res, startedAt);
  } catch (e) {
    fail(e);
  }
}

function apply(res: SyncResult, startedAt: number) {
  const st = get();
  if (res.kind === 'conflict') {
    st.setConflict({ remote: res.remote, localWorkouts: res.localWorkouts });
    st.setStatus('conflict');
    return;
  }
  st.setConflict(undefined);
  // Si hubo cambios mientras se sincronizaba, siguen pendientes.
  const live = get().p.dirtyAt;
  const dirtyAt = res.kind === 'noop' ? res.state.dirtyAt : live != null && live > startedAt ? live : null;
  st.patch({ lastSyncedRev: res.state.lastSyncedRev, dirtyAt, lastSyncAt: Date.now() });
  st.setStatus('idle');
  if (dirtyAt != null) schedule(UPLOAD_DELAY_MS);
}

function fail(e: unknown) {
  const err = e as { code?: string; message?: string };
  const code = err.code ?? '';
  if (code === 'permission-denied') {
    get().setStatus('error', 'Firebase rechazó el acceso. Revisa las reglas de Firestore (docs/NUBE.md).');
  } else if (!navigator.onLine || code === 'unavailable' || err.message === 'timeout') {
    get().setStatus('offline');
    schedule(60_000);
  } else {
    get().setStatus('error', err.message ?? 'Error desconocido.');
  }
}

/** Resuelve un conflicto: 'cloud' trae la copia de la nube; 'device' sube la de este dispositivo. */
export function resolveConflict(choice: 'cloud' | 'device'): Promise<void> {
  get().setConflict(undefined);
  return syncNow(choice === 'cloud' ? 'download' : 'upload');
}
