import Dexie from 'dexie';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { db } from '../db/schema';
import { getSettings } from '../db/settings';
import { exportBackup } from '../db/backup';
import { noteFileName, workoutMarkdown } from '../domain/historyExport';
import { workoutRecordSummary } from '../domain/records';
import { weightAt } from '../domain/body';
import { folderOk, folderSupported, writeInFolder } from './folder';

// Exportación automática a una carpeta (APK): nota Markdown por entrenamiento (Obsidian)
// y copia de seguridad “fuerza-respaldo.json” siempre al día (la puede leer el servidor MCP).

export const BACKUP_FILE = 'Fuerza/fuerza-respaldo.json';

interface ExportStatus {
  at: number | null;
  error: string | null;
  set: (p: Partial<Pick<ExportStatus, 'at' | 'error'>>) => void;
}

export const useExportStatus = create<ExportStatus>()(
  persist((set) => ({ at: null, error: null, set: (p) => set(p) }), { name: 'fuerza.autoExport' }),
);

const cleanPath = (p: string) => p.split('/').map((x) => x.trim()).filter(Boolean).join('/');

async function noteFor(workoutId: number): Promise<{ path: string; text: string } | undefined> {
  const w = await db.workouts.get(workoutId);
  if (!w || w.status !== 'done') return undefined;
  const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const before: typeof sets = [];
  for (const id of w.exerciseOrder) {
    before.push(
      ...(await db.sets
        .where('[exerciseId+completedAt]')
        .between([id, Dexie.minKey], [id, w.startedAt], true, false)
        .toArray()),
    );
  }
  const records = workoutRecordSummary(sets, before);
  const bodyweight = weightAt(await db.bodyLogs.toArray(), w.startedAt);
  const { notesPath } = await getSettings();
  return { path: `${cleanPath(notesPath)}/${noteFileName(w)}`, text: workoutMarkdown(w, sets, exercises, { records, bodyweight }) };
}

/** Tras terminar un entrenamiento: escribe su nota y la copia, según Ajustes. Nunca lanza. */
export async function autoExportWorkout(workoutId: number): Promise<void> {
  if (!folderSupported) return;
  const s = await getSettings();
  if (!s.exportFolder || (!s.exportNotes && !s.exportBackup)) return;
  const status = useExportStatus.getState();
  try {
    if (!(await folderOk(s.exportFolder.uri))) throw new Error('Perdí el permiso de la carpeta: vuelve a elegirla en Ajustes.');
    if (s.exportNotes) {
      const note = await noteFor(workoutId);
      if (note) await writeInFolder(s.exportFolder.uri, note.path, note.text, 'application/octet-stream');
    }
    if (s.exportBackup) await writeBackup(s.exportFolder.uri);
    status.set({ at: Date.now(), error: null });
  } catch (e) {
    status.set({ error: (e as Error).message ?? String(e) });
  }
}

async function writeBackup(uri: string) {
  const backup = await exportBackup({ photos: false });
  await writeInFolder(uri, BACKUP_FILE, JSON.stringify(backup), 'application/json');
}

/** Escribe las notas de todos los entrenamientos (y la copia). Devuelve cuántas notas escribió. */
export async function exportAllNow(onProgress?: (done: number, total: number) => void): Promise<number> {
  const s = await getSettings();
  if (!s.exportFolder) throw new Error('Primero elige una carpeta.');
  if (!(await folderOk(s.exportFolder.uri))) throw new Error('Perdí el permiso de la carpeta: vuelve a elegirla.');
  const ids = (await db.workouts.where('status').equals('done').sortBy('startedAt')).map((w) => w.id);
  let n = 0;
  if (s.exportNotes) {
    for (const id of ids) {
      const note = await noteFor(id);
      if (note) await writeInFolder(s.exportFolder.uri, note.path, note.text);
      onProgress?.(++n, ids.length);
    }
  }
  if (s.exportBackup) await writeBackup(s.exportFolder.uri);
  useExportStatus.getState().set({ at: Date.now(), error: null });
  return n;
}
