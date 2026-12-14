import { db } from './schema';
import type { BodyLog, PhotoPose } from './types';
import { startOfDay } from '../domain/analytics';
import { compressPhoto } from '../domain/body';

/**
 * Guarda o actualiza el registro corporal de un día (uno por día). Los campos `undefined`
 * del parche se borran; para no tocar un campo, no lo incluyas.
 */
export async function saveBodyLog(day: number, patch: Partial<Omit<BodyLog, 'id' | 'date'>>): Promise<void> {
  const date = startOfDay(day);
  await db.transaction('rw', db.bodyLogs, async () => {
    const cur = await db.bodyLogs.where('date').equals(date).first();
    const next: Omit<BodyLog, 'id'> = { ...(cur ?? {}), ...patch, date };
    const measures = next.measures && Object.fromEntries(Object.entries(next.measures).filter(([, v]) => v != null && v > 0));
    next.measures = measures && Object.keys(measures).length ? measures : undefined;
    const empty = next.weight == null && next.bodyFat == null && !next.measures && !next.notes;
    if (cur && empty) await db.bodyLogs.delete(cur.id);
    else if (cur) await db.bodyLogs.put({ ...next, id: cur.id });
    else if (!empty) await db.bodyLogs.add(next as BodyLog);
  });
}

export async function deleteBodyLog(id: number): Promise<void> {
  await db.bodyLogs.delete(id);
}

export async function addPhoto(file: Blob, pose: PhotoPose, date = Date.now()): Promise<number> {
  const { dataUrl, width, height } = await compressPhoto(file);
  return db.photos.add({ date, pose, dataUrl, width, height } as never);
}

export async function deletePhoto(id: number): Promise<void> {
  await db.photos.delete(id);
}
