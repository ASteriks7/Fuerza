import { describe, expect, it } from 'vitest';
import type { Exercise, Workout, WorkoutSet } from '../db/types';
import { SEED_EXERCISES } from '../db/seed';
import { matchImported, parseDateTime, parseHistoryCsv } from './historyImport';
import { historyCsv, noteFileName, workoutMarkdown } from './historyExport';

const LIB = SEED_EXERCISES.map((e, i) => ({ ...e, id: i + 1 })) as Exercise[];
const nameOf = (id?: number) => LIB.find((e) => e.id === id)?.name;

describe('fechas', () => {
  it('formatos habituales', () => {
    const at = new Date(2026, 11, 14, 10, 30).getTime();
    expect(parseDateTime('2026-12-14 10:30:00')).toBe(at);
    expect(parseDateTime('14/12/2026 10:30')).toBe(at);
    expect(parseDateTime('14 Dec 2026, 10:30')).toBe(at);
    expect(parseDateTime('Dec 14, 2026, 10:30 AM')).toBe(at);
    expect(parseDateTime('2026-12-14')).toBe(new Date(2026, 11, 14).getTime());
  });
});

describe('importar historial', () => {
  it('Strong', () => {
    const csv = [
      'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
      '2026-12-01 18:00:00,Pierna,1h,Squat (Barbell),1,140,5,0,0,,,8',
      '2026-12-01 18:00:00,Pierna,1h,Squat (Barbell),2,140,5,0,0,,,8.5',
      '2026-12-01 18:00:00,Pierna,1h,Plank,1,0,0,0,60,,,',
      '2026-12-03 18:00:00,Torso,1h,Bench Press (Barbell),1,100,5,0,0,,,',
    ].join('\n');
    const r = parseHistoryCsv(csv);
    expect(r.format).toBe('strong');
    expect(r.workouts).toHaveLength(2);
    expect(r.workouts[0]).toMatchObject({ name: 'Pierna' });
    expect(r.workouts[0].sets).toHaveLength(3);
    expect(r.workouts[0].sets[1]).toMatchObject({ weight: 140, reps: 5, rpe: 8.5 });
    expect(r.workouts[0].sets[2]).toMatchObject({ reps: 60, unit: 's' });
    expect(nameOf(matchImported('Squat (Barbell)', LIB)?.id)).toBe('Sentadilla');
    expect(nameOf(matchImported('Bench Press (Barbell)', LIB)?.id)).toBe('Press banca');
  });

  it('Hevy, con libras y tipos de serie', () => {
    const csv = [
      '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_lbs","reps","distance_miles","duration_seconds","rpe"',
      '"Push","14 Dec 2026, 10:30","14 Dec 2026, 11:30","","Bench Press (Barbell)","","","0","warmup","135","5","","",""',
      '"Push","14 Dec 2026, 10:30","14 Dec 2026, 11:30","","Bench Press (Barbell)","","","1","normal","225","5","","","9"',
      '"Push","14 Dec 2026, 10:30","14 Dec 2026, 11:30","","Bench Press (Barbell)","","","2","dropset","185","8","","",""',
    ].join('\n');
    const r = parseHistoryCsv(csv);
    expect(r.format).toBe('hevy');
    const w = r.workouts[0];
    expect(w.endedAt! - w.startedAt).toBe(3600_000);
    expect(w.sets.map((s) => s.type)).toEqual(['warmup', 'working', 'drop']);
    expect(w.sets[1].weight).toBeCloseTo(102.06, 1);
  });

  it('FitNotes (sin hora: una sesión por día)', () => {
    const csv = [
      'Date,Exercise,Category,Weight (kgs),Weight Unit,Reps,Distance,Distance Unit,Time,Comment',
      '2026-12-02,Deadlift,Back,200,kgs,3,,,,',
      '2026-12-02,Deadlift,Back,200,kgs,3,,,,',
      "2026-12-02,Farmer's Walk,Forearms,40,kgs,,30,m,,",
    ].join('\n');
    const r = parseHistoryCsv(csv);
    expect(r.format).toBe('fitnotes');
    expect(r.workouts).toHaveLength(1);
    expect(r.workouts[0].sets[2]).toMatchObject({ unit: 'm', reps: 30, weight: 40 });
  });

  it('rechaza archivos sin fecha/ejercicio/reps', () => {
    expect(() => parseHistoryCsv('a,b\n1,2')).toThrow();
  });
});

describe('exportar historial', () => {
  const ex = new Map(LIB.map((e) => [e.id, e]));
  const squat = LIB.find((e) => e.name === 'Sentadilla')!;
  const plank = LIB.find((e) => e.name === 'Plancha')!;
  const at = new Date(2026, 11, 14, 10, 30).getTime();
  const w: Workout = { id: 1, startedAt: at, endedAt: at + 75 * 60_000, status: 'done', name: 'SBD · Día 1', exerciseOrder: [squat.id, plank.id], exerciseNotes: { [squat.id]: 'pausa 2 s' } };
  const sets: WorkoutSet[] = [
    { id: 1, workoutId: 1, exerciseId: squat.id, order: 0, type: 'warmup', weight: 60, reps: 5, completedAt: at },
    { id: 2, workoutId: 1, exerciseId: squat.id, order: 1, type: 'working', weight: 150, reps: 5, rpe: 8, completedAt: at + 1, e1rm: 185 },
    { id: 3, workoutId: 1, exerciseId: plank.id, order: 0, type: 'working', weight: 0, reps: 75, unit: 's', completedAt: at + 2 },
  ];

  it('CSV que se vuelve a importar igual', () => {
    const csv = historyCsv([w], sets, ex);
    expect(csv.split('\r\n')[1]).toContain(';pausa 2 s');
    expect(csv.split('\r\n')[2]).toBe('2026-12-14;10:30;SBD · Día 1;Sentadilla;2;Efectiva;150;5;;;8;185;');
    const back = parseHistoryCsv(csv);
    expect(back.format).toBe('fuerza');
    expect(back.workouts[0].sets).toHaveLength(3);
    expect(back.workouts[0].sets[2]).toMatchObject({ unit: 's', reps: 75 });
  });

  it('nota Markdown con propiedades', () => {
    const md = workoutMarkdown(w, sets, ex, { bodyweight: 100 });
    expect(md).toContain('fecha: 2026-12-14');
    expect(md).toContain('rutina: "SBD"');
    expect(md).toContain('duracion_min: 75');
    expect(md).toContain('> pausa 2 s');
    expect(md).toContain('volumen_kg: 750');
    expect(md).toContain('| 2 | Efectiva | 150 | 5 | 8 | 185 |');
    expect(md).toContain('| 1 | Efectiva | 0 | 1:15 min |');
    expect(noteFileName(w)).toBe('2026-12-14 1030 SBD · Día 1.md');
  });
});
