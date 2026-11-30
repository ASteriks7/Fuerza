// Lógica pura de la sincronización con la nube: trozos de texto y decisión de qué hacer.
// Sin Firebase ni base de datos, así que se prueba fácilmente.

/** Tamaño de cada trozo (caracteres). Firestore admite ~1 MiB por documento; en UTF-8 hay ≤3 bytes por carácter. */
export const CHUNK_CHARS = 250_000;
/** Límite de seguridad del respaldo completo (caracteres): 32 trozos. */
export const MAX_TOTAL_CHARS = 8_000_000;

/** Metadatos de la copia que vive en la nube. */
export interface CloudMeta {
  /** Contador de versión: sube 1 con cada subida. */
  rev: number;
  /** Cuándo se subió (epoch ms, reloj del dispositivo que subió). */
  updatedAt: number;
  chunkCount: number;
  /** Dispositivo que subió esta versión. */
  deviceId: string;
  /** Solo informativo: entrenamientos en la copia. */
  workouts: number;
}

/** Parte un texto en trozos sin romper pares sustitutos (emojis), que Firestore dañaría. */
export function chunkString(text: string, size = CHUNK_CHARS): string[] {
  if (!text) return [''];
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + size, text.length);
    if (end < text.length) {
      const c = text.charCodeAt(end - 1);
      if (c >= 0xd800 && c <= 0xdbff) end -= 1;
    }
    out.push(text.slice(i, end));
    i = end;
  }
  return out;
}

export const joinChunks = (chunks: string[]): string => chunks.join('');

export type SyncAction = 'noop' | 'upload' | 'download' | 'conflict';

export interface DecideInput {
  /** `rev` de la copia en la nube (null si no hay ninguna). */
  remoteRev: number | null;
  /** `rev` de la última copia con la que este dispositivo se sincronizó (null si nunca). */
  lastSyncedRev: number | null;
  /** Hay cambios locales sin subir. */
  dirty: boolean;
  /** Este dispositivo no tiene entrenamientos, rutinas ni metas (solo la biblioteca base). */
  localEmpty: boolean;
}

/**
 * Qué hacer al sincronizar. Regla de oro: nunca se pisan datos sin preguntar.
 * Si ambos lados tienen cambios distintos, es un conflicto y decide la persona.
 */
export function decideSync({ remoteRev, lastSyncedRev, dirty, localEmpty }: DecideInput): SyncAction {
  if (remoteRev == null) return localEmpty ? 'noop' : 'upload';
  if (lastSyncedRev == null) return localEmpty ? 'download' : 'conflict';
  if (remoteRev === lastSyncedRev) return dirty ? 'upload' : 'noop';
  if (remoteRev > lastSyncedRev) return dirty ? 'conflict' : 'download';
  return dirty ? 'upload' : 'noop';
}
