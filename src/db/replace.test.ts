import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import { replaceExerciseInWorkout, setExerciseNote } from './workouts';
import type { WorkoutSet } from './types';

let A = 0, B = 0, C = 0, P = 0;
beforeEach(async () => {
  await db.open();
  await Promise.all([db.workouts.clear(), db.sets.clear()]);
  const ex = await db.exercises.toArray();
  const id = (n: string) => ex.find((e) => e.name === n)!.id;
  A = id('Press banca');
  B = id('Press banca con mancuernas');
  C = id('Remo con barra');
  P = id('Plancha');
});

const add = (exerciseId: number, order: number, done = false, extra: Partial<WorkoutSet> = {}) =>
  db.sets.add({ workoutId: 1, exerciseId, order, type: 'working', weight: 100, reps: 5, ...(done && { completedAt: Date.now() + order, e1rm: 116 }), ...extra } as WorkoutSet);

describe('reemplazar ejercicio en la sesión', () => {
  it('sin series hechas: cambia en su lugar y conserva nota, descanso y superserie', async () => {
    await db.workouts.add({ id: 1, startedAt: 1, status: 'active', exerciseOrder: [A, C], restByExercise: { [A]: 240 }, supersets: { [A]: 'A', [C]: 'A' }, exerciseNotes: { [A]: 'agarre cerrado' } });
    await add(A, 0, false, { type: 'top', reps: 3 });
    await add(A, 1);
    expect(await replaceExerciseInWorkout(1, A, B)).toBe(true);
    const w = (await db.workouts.get(1))!;
    expect(w.exerciseOrder).toEqual([B, C]);
    expect(w.restByExercise).toEqual({ [B]: 240 });
    expect(w.exerciseNotes).toEqual({ [B]: 'agarre cerrado' });
    expect(w.supersets).toEqual({ [B]: 'A', [C]: 'A' });
    const sets = await db.sets.where('workoutId').equals(1).sortBy('order');
    expect(sets.map((s) => [s.exerciseId, s.type, s.reps, s.weight])).toEqual([[B, 'top', 3, undefined], [B, 'working', 5, undefined]]);
  });

  it('con series hechas: las hechas se quedan y el nuevo va después con las pendientes', async () => {
    await db.workouts.add({ id: 1, startedAt: 1, status: 'active', exerciseOrder: [A, C] });
    await add(A, 0, true);
    await add(A, 1);
    await add(A, 2);
    await replaceExerciseInWorkout(1, A, B);
    const w = (await db.workouts.get(1))!;
    expect(w.exerciseOrder).toEqual([A, B, C]);
    expect(await db.sets.where('exerciseId').equals(A).count()).toBe(1);
    expect((await db.sets.where('exerciseId').equals(B).toArray()).map((s) => s.order)).toEqual([0, 1]);
  });

  it('pasa la unidad a un ejercicio por tiempo y no admite duplicados', async () => {
    await db.workouts.add({ id: 1, startedAt: 1, status: 'active', exerciseOrder: [A, C] });
    await add(A, 0);
    expect(await replaceExerciseInWorkout(1, A, C)).toBe(false);
    await replaceExerciseInWorkout(1, A, P);
    expect((await db.sets.where('exerciseId').equals(P).first())?.unit).toBe('s');
  });

  it('notas por ejercicio', async () => {
    await db.workouts.add({ id: 1, startedAt: 1, status: 'active', exerciseOrder: [A] });
    await setExerciseNote(1, A, 'pausa 2 s');
    expect((await db.workouts.get(1))!.exerciseNotes).toEqual({ [A]: 'pausa 2 s' });
    await setExerciseNote(1, A, undefined);
    expect((await db.workouts.get(1))!.exerciseNotes).toBeUndefined();
  });
});
