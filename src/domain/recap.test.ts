import { describe, expect, it } from 'vitest';
import type { Exercise, Workout, WorkoutSet } from '../db/types';
import { activityHeatmap, heatLevel, monthRecap } from './recap';

const ex: Exercise[] = [
  { id: 1, name: 'Sentadilla', category: 'squat', equipment: 'barbell', sbdSlot: 'S', isCustom: false, archived: 0, muscles: { primary: ['quads', 'glutes'], secondary: [] } },
  { id: 2, name: 'Curl', category: 'upper', equipment: 'dumbbell', isCustom: false, archived: 0, muscles: { primary: ['biceps'], secondary: [] } },
];
const at = (m: number, d: number) => new Date(2026, m, d, 10).getTime();
let sid = 1;
const w = (id: number, m: number, d: number): Workout => ({ id, startedAt: at(m, d), endedAt: at(m, d) + 3600_000, status: 'done', exerciseOrder: [1, 2] });
const s = (wid: number, exId: number, weight: number, reps: number, ts: number): WorkoutSet => ({
  id: sid++, workoutId: wid, exerciseId: exId, order: 0, type: 'working', weight, reps, completedAt: ts, e1rm: weight * (1 + reps / 30),
});

describe('resumen del mes', () => {
  const workouts = [w(1, 10, 20), w(2, 11, 2), w(3, 11, 9)];
  const sets = [
    s(1, 1, 140, 5, at(10, 20)),
    s(2, 1, 145, 5, at(11, 2)), s(2, 1, 145, 5, at(11, 2) + 1), s(2, 2, 15, 10, at(11, 2) + 2),
    s(3, 1, 150, 5, at(11, 9)),
  ];
  it('cuenta, compara y detecta récords', () => {
    const r = monthRecap(2026, 11, workouts, sets, ex);
    expect(r).toMatchObject({ workouts: 2, sets: 4, days: 2, minutes: 120, tonnage: 145 * 5 * 2 + 150 + 15 * 10 + 150 * 5 - 150 });
    expect(r.topExercise).toEqual({ id: 1, sets: 3 });
    expect(r.topMuscle?.muscle).toBe('quads');
    expect(r.prev).toEqual({ workouts: 1, sets: 1, tonnage: 700 });
    expect(r.records).toBeGreaterThan(0);
    expect(r.bestLifts[0].e1rm).toBeCloseTo(175, 0);
  });
});

describe('mapa de actividad', () => {
  it('53 semanas de lunes a domingo, futuro en null', () => {
    const now = new Date(2026, 11, 16, 12).getTime(); // miércoles
    const grid = activityHeatmap([s(9, 1, 100, 5, new Date(2026, 11, 14, 9).getTime())], 53, now);
    expect(grid).toHaveLength(53);
    const last = grid.at(-1)!;
    expect(last[0]?.sets).toBe(1); // lunes 14
    expect(last[2]).not.toBeNull(); // miércoles (hoy)
    expect(last[3]).toBeNull(); // jueves: futuro
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(20)).toBe(3);
  });
});
