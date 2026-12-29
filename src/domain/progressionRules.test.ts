import { describe, expect, it } from 'vitest';
import type { WorkoutSet } from '../db/types';
import { suggestByRule } from './progressionRules';

let id = 1;
/** Sesión: lista de [peso, reps, rpe?]. */
const ses = (wid: number, rows: [number, number, number?][]): WorkoutSet[] =>
  rows.map(([weight, reps, rpe], i) => ({ id: id++, workoutId: wid, exerciseId: 1, order: i, type: 'working', weight, reps, rpe, completedAt: wid * 1000 + i }));
const ctx = (sessions: WorkoutSet[][], extra = {}) => ({ sessions, increment: 2.5, ...extra });

describe('lineal', () => {
  it('sube si completa, repite si no y descarga tras 3 fallos', () => {
    expect(suggestByRule({ kind: 'linear' }, ctx([ses(3, [[100, 5], [100, 5], [100, 5]])]))).toMatchObject({ weight: 102.5, kind: 'up' });
    const fail = (w: number) => ses(w, [[100, 5], [100, 4]]);
    expect(suggestByRule({ kind: 'linear' }, ctx([fail(3), fail(2)], { plannedReps: 5 }))).toMatchObject({ weight: 100, kind: 'same' });
    expect(suggestByRule({ kind: 'linear' }, ctx([fail(3), fail(2), fail(1)], { plannedReps: 5 }))).toMatchObject({ weight: 90, kind: 'down' });
  });
  it('respeta el tope de RPE', () => {
    const s = [ses(1, [[100, 5, 9.5]])];
    expect(suggestByRule({ kind: 'linear', maxRpe: 9 }, ctx(s))).toMatchObject({ kind: 'same' });
  });
  it('usa el incremento propio del ejercicio', () => {
    expect(suggestByRule({ kind: 'linear', increment: 1 }, ctx([ses(1, [[20, 10]])]))?.weight).toBe(21);
  });
});

describe('doble progresión', () => {
  it('sube reps dentro del rango y el peso al llegar al tope', () => {
    const rule = { kind: 'double' as const, low: 8, high: 12 };
    expect(suggestByRule(rule, ctx([ses(1, [[40, 10], [40, 9], [40, 9]])]))).toMatchObject({ weight: 40, reps: 10, kind: 'same' });
    expect(suggestByRule(rule, ctx([ses(1, [[40, 12], [40, 12], [40, 12]])]))).toMatchObject({ weight: 42.5, reps: 8, kind: 'up' });
    expect(suggestByRule(rule, ctx([ses(1, [[40, 7], [40, 6]])]))).toMatchObject({ weight: 40, reps: 8, kind: 'same' });
  });
});

describe('por volumen', () => {
  it('suma series hasta el máximo y luego sube el peso', () => {
    const rule = { kind: 'volume' as const, high: 10, sets: 3, maxSets: 5 };
    expect(suggestByRule(rule, ctx([ses(1, [[50, 10], [50, 10], [50, 10]])]))).toMatchObject({ sets: 4, weight: 50 });
    expect(suggestByRule(rule, ctx([ses(1, Array(5).fill([50, 10]))]))).toMatchObject({ sets: 3, weight: 52.5, kind: 'up' });
    expect(suggestByRule(rule, ctx([ses(1, [[50, 10], [50, 8]])]))).toMatchObject({ sets: 2, kind: 'same' });
  });
});

describe('AMRAP', () => {
  const rule = { kind: 'amrap' as const, low: 5, high: 8 };
  it('decide con la última serie', () => {
    expect(suggestByRule(rule, ctx([ses(1, [[100, 5], [100, 9]])]))).toMatchObject({ weight: 102.5, kind: 'up' });
    expect(suggestByRule(rule, ctx([ses(1, [[100, 5], [100, 12]])]))).toMatchObject({ weight: 105, kind: 'up' });
    expect(suggestByRule(rule, ctx([ses(1, [[100, 5], [100, 6]])]))).toMatchObject({ weight: 100, kind: 'same' });
    expect(suggestByRule(rule, ctx([ses(1, [[100, 5], [100, 3]])]))).toMatchObject({ weight: 90, kind: 'down' });
  });
});

describe('manual y automática', () => {
  it('manual no sugiere; automática usa la lógica general', () => {
    expect(suggestByRule({ kind: 'manual' }, ctx([ses(1, [[100, 5]])]))).toBeUndefined();
    expect(suggestByRule(undefined, ctx([ses(1, [[100, 5, 8]])]))).toMatchObject({ weight: 102.5, rule: 'auto' });
  });
});

describe('Bilbo', () => {
  it('sube mientras llega a 15 reps y reinicia el ciclo cuando no', () => {
    const rule = { kind: 'bilbo' as const };
    expect(suggestByRule(rule, ctx([ses(3, [[60, 20]])]))).toMatchObject({ weight: 62.5, sets: 1, kind: 'up' });
    // Ciclo: 60 → 62.5 → 65 → 67.5 (12 reps) ⇒ reinicia en 60 + 5 = 65.
    const s = [ses(4, [[67.5, 12]]), ses(3, [[65, 15]]), ses(2, [[62.5, 18]]), ses(1, [[60, 22]]), ses(0, [[80, 5]])];
    expect(suggestByRule(rule, ctx(s))).toMatchObject({ weight: 65, sets: 1, kind: 'down' });
  });
});
