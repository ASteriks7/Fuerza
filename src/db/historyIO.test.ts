import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db } from './schema';
import { importHistory, planHistoryImport, exportHistoryCsv } from './historyIO';
import { parseHistoryCsv } from '../domain/historyImport';

const CSV = [
  'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
  '2026-11-01 18:00:00,Pierna,1h,Squat (Barbell),1,140,5,0,0,,,8',
  '2026-11-01 18:00:00,Pierna,1h,Squat (Barbell),2,140,5,0,0,,,',
  '2026-11-01 18:00:00,Pierna,1h,Zottman Curl Machine,1,20,10,0,0,,,',
  '2026-11-01 18:00:00,Pierna,1h,Plank,1,0,0,0,60,,,',
].join('\n');

describe('importar historial a la base', () => {
  it('crea entrenamientos, series y ejercicios nuevos, y no duplica', async () => {
    await db.open();
    const parsed = parseHistoryCsv(CSV);
    const plan = await planHistoryImport(parsed);
    expect(plan.mapping.find((m) => m.raw === 'Squat (Barbell)')).toMatchObject({ name: 'Sentadilla', isNew: false });
    expect(plan.mapping.find((m) => m.raw === 'Zottman Curl Machine')?.isNew).toBe(true);
    const r = await importHistory(parsed, plan);
    expect(r).toEqual({ workouts: 1, sets: 4, created: 1 });
    const sets = await db.sets.toArray();
    expect(sets.find((s) => s.weight === 140)?.e1rm).toBeGreaterThan(140);
    expect(sets.find((s) => s.unit === 's')?.reps).toBe(60);

    // Segunda vez: se salta por duplicado.
    const again = await importHistory(parsed, await planHistoryImport(parsed));
    expect(again.workouts).toBe(0);

    const { csv, workouts } = await exportHistoryCsv();
    expect(workouts).toBe(1);
    expect(csv).toContain('Sentadilla;1;Efectiva;140;5');
  });
});
