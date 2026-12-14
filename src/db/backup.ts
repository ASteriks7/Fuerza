import { db } from './schema';
import { syncSeedExercises } from './seed';
import { shareFile } from '../lib/share';

const TABLES = ['exercises', 'routines', 'workouts', 'sets', 'settings', 'goals', 'bodyLogs', 'photos'] as const;
/** Tablas que una copia antigua puede no traer (se importan vacías). */
const OPTIONAL: readonly TableName[] = ['goals', 'bodyLogs'];
/**
 * Tablas que pueden faltar a propósito (las fotos no van a la nube por tamaño). Si faltan,
 * importar la copia NO toca lo que haya en el dispositivo.
 */
const KEEP_IF_MISSING: readonly TableName[] = ['photos'];
type TableName = (typeof TABLES)[number];

export interface Backup {
  app: 'fuerza';
  version: 1;
  exportedAt: string;
  tables: Partial<Record<TableName, unknown[]>> & Record<Exclude<TableName, 'photos'>, unknown[]>;
}

export async function exportBackup(opts: { photos?: boolean } = {}): Promise<Backup> {
  const withPhotos = opts.photos ?? true;
  const names = TABLES.filter((t) => withPhotos || t !== 'photos');
  const tables = {} as Backup['tables'];
  await db.transaction('r', names.map((t) => db.table(t)), async () => {
    for (const t of names) (tables as Record<string, unknown[]>)[t] = await db.table(t).toArray();
  });
  return { app: 'fuerza', version: 1, exportedAt: new Date().toISOString(), tables };
}

/** Guarda/comparte la copia (en la APK abre el menú Compartir: Drive, WhatsApp, Archivos…). */
export function downloadJson(data: unknown, filename: string) {
  void shareFile(filename, JSON.stringify(data), 'application/json', 'Copia de seguridad de Fuerza');
}

export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const b = data as Partial<Backup>;
  if (b?.app !== 'fuerza' || b.version !== 1 || typeof b.tables !== 'object' || !b.tables) {
    throw new Error('El archivo no es un respaldo de Fuerza.');
  }
  for (const t of TABLES) {
    if (KEEP_IF_MISSING.includes(t) && b.tables[t] == null) continue;
    if (OPTIONAL.includes(t) && b.tables[t] == null) b.tables[t] = [];
    if (!Array.isArray(b.tables[t])) throw new Error(`Falta la tabla "${t}" en el respaldo.`);
  }
  return b as Backup;
}

/** Reemplaza TODOS los datos locales por los del respaldo (en una transacción). */
export async function importBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = backup.tables[t];
      if (rows == null) continue; // p. ej. fotos: la copia de la nube no las trae y se conservan las locales
      await db.table(t).clear();
      await db.table(t).bulkAdd(rows);
    }
    // Una copia antigua puede no traer los ejercicios ni los músculos nuevos.
    await syncSeedExercises(db.exercises);
  });
}
