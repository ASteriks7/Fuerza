import { chunkString, decideSync, joinChunks, MAX_TOTAL_CHARS, type CloudMeta, type SyncAction } from './snapshot';

// Motor de sincronización. Recibe la nube y los datos locales como dependencias:
// así se prueba sin Firebase ni IndexedDB reales.

export interface CloudStore {
  getMeta(): Promise<CloudMeta | null>;
  getChunks(meta: CloudMeta): Promise<string[]>;
  /** Reemplaza la copia completa (meta + trozos) de forma atómica y borra los trozos sobrantes. */
  putSnapshot(meta: CloudMeta, chunks: string[], previousChunkCount: number): Promise<void>;
}

export interface LocalData {
  exportJson(): Promise<{ json: string; workouts: number }>;
  importJson(json: string): Promise<void>;
  isEmpty(): Promise<boolean>;
}

export interface SyncState {
  lastSyncedRev: number | null;
  /** Momento del último cambio local sin subir (null = al día). */
  dirtyAt: number | null;
}

export type SyncResult =
  | { kind: 'noop'; state: SyncState }
  | { kind: 'uploaded'; state: SyncState; meta: CloudMeta }
  | { kind: 'downloaded'; state: SyncState; meta: CloudMeta }
  | { kind: 'conflict'; state: SyncState; remote: CloudMeta; localWorkouts: number };

export async function runSync(
  store: CloudStore,
  local: LocalData,
  state: SyncState,
  deviceId: string,
  force?: 'upload' | 'download',
  now: number = Date.now(),
): Promise<SyncResult> {
  const remote = await store.getMeta();
  let action: SyncAction;
  if (force) {
    action = force;
  } else {
    action = decideSync({
      remoteRev: remote?.rev ?? null,
      lastSyncedRev: state.lastSyncedRev,
      dirty: state.dirtyAt != null,
      localEmpty: await local.isEmpty(),
    });
  }

  if (action === 'noop') return { kind: 'noop', state };

  if (action === 'conflict') {
    const { workouts } = await local.exportJson();
    return { kind: 'conflict', state, remote: remote!, localWorkouts: workouts };
  }

  if (action === 'download') {
    if (!remote) throw new Error('Todavía no hay una copia en la nube.');
    const chunks = await store.getChunks(remote);
    if (chunks.length !== remote.chunkCount) throw new Error('La copia de la nube está incompleta. Vuelve a subirla desde el otro dispositivo.');
    await local.importJson(joinChunks(chunks));
    return { kind: 'downloaded', meta: remote, state: { lastSyncedRev: remote.rev, dirtyAt: null } };
  }

  // upload
  const { json, workouts } = await local.exportJson();
  if (json.length > MAX_TOTAL_CHARS) throw new Error('Tus datos superan el límite de la copia en la nube.');
  const chunks = chunkString(json);
  const rev = Math.max(remote?.rev ?? 0, state.lastSyncedRev ?? 0) + 1;
  const meta: CloudMeta = { rev, updatedAt: now, chunkCount: chunks.length, deviceId, workouts };
  await store.putSnapshot(meta, chunks, remote?.chunkCount ?? 0);
  return { kind: 'uploaded', meta, state: { lastSyncedRev: rev, dirtyAt: null } };
}
