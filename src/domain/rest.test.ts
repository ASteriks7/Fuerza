import { describe, expect, it } from 'vitest';
import type { SetType, WorkoutSet } from '../db/types';
import { nextInSuperset, restAfter, type RestContext } from './rest';

let id = 0;
const set = (exerciseId: number, order: number, type: SetType = 'working', done = false): WorkoutSet => ({
  id: ++id,
  workoutId: 1,
  exerciseId,
  order,
  type,
  weight: 100,
  reps: 5,
  completedAt: done ? 1 : undefined,
});
const base = (sets: WorkoutSet[], extra: Partial<RestContext> = {}): RestContext => ({
  exerciseSets: sets.filter((s) => s.exerciseId === 1),
  exerciseOrder: [1, 2, 3],
  workoutSets: sets,
  restWorkingSec: 180,
  restWarmupSec: 90,
  restMiniSec: 20,
  ...extra,
});

describe('descanso según el tipo de serie', () => {
  it('drop set: sin descanso; rest-pause y cluster: mini descanso', () => {
    const a = [set(1, 0), set(1, 1, 'drop'), set(1, 2, 'restpause')];
    expect(restAfter(a[0], base(a))).toEqual({ seconds: 0, reason: 'drop' });
    expect(restAfter(a[1], base(a))).toEqual({ seconds: 20, reason: 'mini' });
    // La última del bloque descansa lo normal.
    expect(restAfter(a[2], base(a))).toEqual({ seconds: 180, reason: 'normal' });
  });

  it('calentamiento y descanso de la rutina', () => {
    const a = [set(1, 0, 'warmup'), set(1, 1)];
    expect(restAfter(a[0], base(a)).seconds).toBe(90);
    expect(restAfter(a[1], base(a, { restSec: 240 })).seconds).toBe(240);
  });
});

describe('superseries', () => {
  it('pasa al siguiente ejercicio sin descanso y descansa al cerrar la ronda', () => {
    const sets = [set(1, 0, 'working', true), set(1, 1), set(2, 0), set(2, 1)];
    const ctx = base(sets, { supersets: { 1: 'A', 2: 'A' } });
    expect(restAfter(sets[0], ctx)).toEqual({ seconds: 0, reason: 'superset' });
    expect(nextInSuperset(1, ctx)).toBe(2);
    // Desde el último del grupo: descanso normal y vuelve al primero.
    const ctx2 = { ...ctx, exerciseSets: sets.filter((s) => s.exerciseId === 2) };
    expect(restAfter(sets[2], ctx2)).toEqual({ seconds: 180, reason: 'normal' });
    expect(nextInSuperset(2, ctx)).toBe(1);
  });

  it('si al resto del grupo no le quedan series, descansa normal', () => {
    const sets = [set(1, 0), set(2, 0, 'working', true)];
    const ctx = base(sets, { supersets: { 1: 'A', 2: 'A' } });
    expect(restAfter(sets[0], ctx).seconds).toBe(180);
  });
});
