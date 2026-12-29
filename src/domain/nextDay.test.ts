import { describe, expect, it } from 'vitest';
import type { Routine, Workout } from '../db/types';
import { nextRoutineDay } from './nextDay';

const day = (id: string, n = 1) => ({ id, name: `Día ${id}`, exercises: Array.from({ length: n }, () => ({ exerciseId: 1, sets: [] })) });
const r: Routine = { id: 1, name: 'SBD', updatedAt: 1, days: [day('1'), day('2'), day('3', 0), day('4')] };
const w = (dayId: string | undefined, at: number, name?: string): Workout => ({ id: at, startedAt: at, status: 'done', exerciseOrder: [], routineId: 1, dayId, name });

describe('siguiente día de la rutina', () => {
  it('sigue al último hecho, salta días vacíos y vuelve al inicio', () => {
    expect(nextRoutineDay([r], [])?.dayIndex).toBe(0);
    expect(nextRoutineDay([r], [w('1', 5)])?.dayIndex).toBe(1);
    expect(nextRoutineDay([r], [w('1', 5), w('2', 6)])?.dayIndex).toBe(3);
    expect(nextRoutineDay([r], [w('4', 9)])?.dayIndex).toBe(0);
  });
  it('reconoce entrenamientos antiguos por el nombre', () => {
    expect(nextRoutineDay([r], [w(undefined, 3, 'SBD · Día 2')])?.dayIndex).toBe(3);
  });
});
