import { create } from 'zustand';
import type { CloudUser } from './auth';
import type { CloudMeta } from './snapshot';

// Estado de la nube que es propio de ESTE dispositivo. Va en localStorage y no en la base
// de datos de la app a propósito: así no viaja dentro de los respaldos ni se pisa al restaurar.
const KEY = 'fuerza.cloud.v1';

export interface CloudPersisted {
  /** Interruptor “Sincronización automática”. Apagado = la app es 100 % local. */
  enabled: boolean;
  /** `rev` de la última copia con la que este dispositivo se sincronizó. */
  lastSyncedRev: number | null;
  /** Hay cambios locales sin subir (momento del último cambio). */
  dirtyAt: number | null;
  lastSyncAt: number | null;
  deviceId: string;
}

export type CloudStatus =
  | 'unconfigured' // esta compilación no trae Firebase
  | 'off' // interruptor apagado
  | 'signin' // encendido, pero falta iniciar sesión
  | 'idle' // al día
  | 'syncing'
  | 'offline'
  | 'conflict'
  | 'error';

interface CloudStoreState {
  p: CloudPersisted;
  status: CloudStatus;
  message?: string;
  user: CloudUser | null;
  conflict?: { remote: CloudMeta; localWorkouts: number };
  patch: (p: Partial<CloudPersisted>) => void;
  setStatus: (status: CloudStatus, message?: string) => void;
  setUser: (u: CloudUser | null) => void;
  setConflict: (c: CloudStoreState['conflict']) => void;
}

function newDeviceId(): string {
  return crypto.randomUUID?.() ?? `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function load(): CloudPersisted {
  const base: CloudPersisted = { enabled: false, lastSyncedRev: null, dirtyAt: null, lastSyncAt: null, deviceId: newDeviceId() };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...(JSON.parse(raw) as Partial<CloudPersisted>) };
  } catch {
    /* almacenamiento no disponible o corrupto: se parte de cero */
  }
  return base;
}

function save(p: CloudPersisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento: el estado vive solo en memoria */
  }
}

export const useCloud = create<CloudStoreState>()((set, get) => {
  const initial = load();
  save(initial);
  return {
    p: initial,
    status: 'off',
    user: null,
    patch: (patch) => {
      const p = { ...get().p, ...patch };
      save(p);
      set({ p });
    },
    setStatus: (status, message) => set({ status, message }),
    setUser: (user) => set({ user }),
    setConflict: (conflict) => set({ conflict }),
  };
});
