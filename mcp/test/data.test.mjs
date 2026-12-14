import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore } from '../data.mjs';

const now = Date.now();
const DAY = 86_400_000;
const data = {
  app: 'fuerza',
  version: 1,
  exportedAt: new Date(now).toISOString(),
  tables: {
    exercises: [
      { id: 1, name: 'Sentadilla', sbdSlot: 'S', muscles: { primary: ['quads', 'glutes'], secondary: ['adductors'] } },
      { id: 2, name: 'Plancha', measure: 'time', muscles: { primary: ['abs'], secondary: [] } },
    ],
    workouts: [{ id: 10, startedAt: now - 2 * DAY, endedAt: now - 2 * DAY + 3600_000, status: 'done', name: 'Pierna', exerciseOrder: [1, 2] }],
    sets: [
      { id: 1, workoutId: 10, exerciseId: 1, order: 0, type: 'working', weight: 150, reps: 5, rpe: 8, e1rm: 185, completedAt: now - 2 * DAY + 1 },
      { id: 2, workoutId: 10, exerciseId: 2, order: 0, type: 'working', weight: 0, reps: 60, unit: 's', completedAt: now - 2 * DAY + 2 },
    ],
    bodyLogs: [{ id: 1, date: now - DAY, weight: 100 }],
    settings: [],
    routines: [],
    goals: [],
  },
};

test('resumen, entrenamientos y progreso', () => {
  const s = makeStore(data);
  const sum = s.summary();
  assert.equal(sum.entrenamientos_totales, 1);
  assert.equal(sum.sbd_ultimos_120_dias[0].e1rm_kg, 185);
  assert.equal(sum.peso_corporal_kg, 100);
  const w = s.listWorkouts({});
  assert.equal(w[0].volumen_kg, 750);
  assert.deepEqual(w[0].ejercicios[1].series, ['60 s']);
  const p = s.exerciseProgress({ ejercicio: 'sentadilla' });
  assert.equal(p.records['5RM'].kg, 150);
  const v = s.weeklyVolume({ semanas: 2 });
  assert.equal(v.length, 2);
  assert.ok(v.some((x) => x.series === 2));
});
