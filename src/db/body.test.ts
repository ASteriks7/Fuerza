import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import { saveBodyLog } from './body';
import { exportBackup, importBackup, parseBackup } from './backup';

const DAY = 86_400_000;

beforeEach(async () => {
  await db.open();
  await Promise.all([db.bodyLogs.clear(), db.photos.clear()]);
});

describe('registro corporal', () => {
  it('un registro por día que se combina y se borra al quedar vacío', async () => {
    const day = new Date(2026, 11, 10, 9).getTime();
    await saveBodyLog(day, { weight: 100 });
    await saveBodyLog(day + 3600_000, { measures: { waist: 95 } });
    let logs = await db.bodyLogs.toArray();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ weight: 100, measures: { waist: 95 }, date: new Date(2026, 11, 10).getTime() });
    await saveBodyLog(day, { weight: undefined, measures: { waist: undefined } });
    logs = await db.bodyLogs.toArray();
    expect(logs).toHaveLength(0);
  });
});

describe('copia de seguridad', () => {
  it('la copia de la nube no lleva fotos y al importarla se conservan las locales', async () => {
    await db.photos.add({ date: DAY, pose: 'front', dataUrl: 'data:image/jpeg;base64,AA', width: 1, height: 1 } as never);
    await saveBodyLog(DAY * 3, { weight: 90 });
    const cloud = await exportBackup({ photos: false });
    expect(cloud.tables.photos).toBeUndefined();
    expect(cloud.tables.bodyLogs).toHaveLength(1);
    await importBackup(parseBackup(JSON.stringify(cloud)));
    expect(await db.photos.count()).toBe(1);

    const full = await exportBackup();
    expect(full.tables.photos).toHaveLength(1);
  });

  it('una copia antigua sin registro corporal se importa vacía', async () => {
    const old = await exportBackup({ photos: false });
    delete (old.tables as Record<string, unknown>).bodyLogs;
    const parsed = parseBackup(JSON.stringify(old));
    expect(parsed.tables.bodyLogs).toEqual([]);
  });
});
