import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { FuerzaDB } from './schema';
import { SEED_EXERCISES } from './seed';

// Simula a alguien que ya tenía la app (base v1, ejercicios sin músculos) y actualiza.
describe('actualización de la base v1 → v2', () => {
  it('rellena músculos, añade ejercicios nuevos y respeta los datos del usuario', async () => {
    const name = 'upgrade-test';
    const v1 = new Dexie(name);
    v1.version(1).stores({
      exercises: '++id, name, category, isCustom, archived',
      routines: '++id, name, updatedAt',
      workouts: '++id, startedAt, status, routineId',
      sets: '++id, workoutId, exerciseId, [exerciseId+completedAt], completedAt',
      settings: 'key',
    });
    await v1.open();
    await v1.table('exercises').bulkAdd([
      { name: 'Sentadilla', category: 'squat', equipment: 'barbell', barWeight: 20, sbdSlot: 'S', oneRepMax: 200, isCustom: false, archived: 0 },
      { name: 'Press banca', category: 'bench', equipment: 'barbell', barWeight: 20, sbdSlot: 'B', isCustom: false, archived: 0 },
      { name: 'Mi ejercicio raro', category: 'core', equipment: 'bodyweight', isCustom: true, archived: 0 },
    ]);
    await v1.table('sets').add({ workoutId: 1, exerciseId: 1, order: 0, type: 'working', weight: 150, reps: 5, completedAt: 1 });
    v1.close();

    const db = new FuerzaDB(name);
    await db.open();
    const all = await db.exercises.toArray();
    const squat = all.find((e) => e.name === 'Sentadilla')!;

    expect(squat.id).toBe(1); // mismo id: el historial sigue apuntando bien
    expect(squat.oneRepMax).toBe(200); // no pisa lo que el usuario configuró
    expect(squat.muscles?.primary).toContain('quads');
    expect(all.find((e) => e.name === 'Mi ejercicio raro')?.muscles).toBeUndefined();
    expect(all.some((e) => e.name === 'Arrancada')).toBe(true);
    expect(all.some((e) => e.name === 'Salto al cajón')).toBe(true);
    expect(all.filter((e) => e.name === 'Sentadilla')).toHaveLength(1); // sin duplicados
    expect(all).toHaveLength(SEED_EXERCISES.length + 1);
    expect(await db.sets.count()).toBe(1);
    db.close();
    await Dexie.delete(name);
  });

  it('todos los ejercicios del catálogo tienen músculos y nombres únicos', () => {
    const names = SEED_EXERCISES.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const e of SEED_EXERCISES) expect(e.muscles?.primary.length, e.name).toBeGreaterThan(0);
  });
});

describe('actualización de la base v3 → v4', () => {
  it('añade los ejercicios de core sin duplicar los que el usuario ya creó', async () => {
    const name = 'upgrade-test-v4';
    const v3 = new Dexie(name);
    v3.version(3).stores({
      exercises: '++id, name, category, isCustom, archived',
      routines: '++id, name, updatedAt',
      workouts: '++id, startedAt, status, routineId',
      sets: '++id, workoutId, exerciseId, [exerciseId+completedAt], completedAt',
      settings: 'key',
      goals: '++id, exerciseId',
    });
    await v3.open();
    await v3.table('exercises').bulkAdd([
      { name: 'Sentadilla', category: 'squat', equipment: 'barbell', barWeight: 20, sbdSlot: 'S', isCustom: false, archived: 0 },
      // Creado al importar una rutina antes de que existiera en el catálogo.
      { name: 'Dragon flag', category: 'core', equipment: 'bodyweight', isCustom: true, archived: 0, muscles: { primary: ['abs'], secondary: [] } },
      { name: 'Remo con apoyo en pecho', category: 'back', equipment: 'machine', isCustom: true, archived: 0 },
    ]);
    v3.close();

    const db = new FuerzaDB(name);
    await db.open();
    const all = await db.exercises.toArray();
    expect(all.filter((e) => e.name === 'Dragon flag')).toHaveLength(1);
    expect(all.find((e) => e.name === 'Dragon flag')?.id).toBe(2);
    expect(all.some((e) => e.name === 'Hiperextensión lumbar')).toBe(true);
    expect(all.some((e) => e.name === 'Caminata de manos (handstand walk)')).toBe(true);
    expect(all.filter((e) => e.name === 'Remo con apoyo en pecho')).toHaveLength(1);
    expect(all.find((e) => e.name === 'Remo con apoyo en pecho')?.muscles?.primary).toContain('upperBack'); // rellena músculos
    expect(all.some((e) => e.name === 'Paseo overhead con barra')).toBe(true);
    expect(all.some((e) => e.name === 'Curl martillo')).toBe(true);
    expect(all).toHaveLength(SEED_EXERCISES.length);
    db.close();
    await Dexie.delete(name);
  });
});

describe('actualización de la base v5 → v6', () => {
  it('marca los ejercicios por tiempo/distancia y sus series antiguas', async () => {
    const name = 'upgrade-test-v6';
    const v5 = new Dexie(name);
    v5.version(5).stores({
      exercises: '++id, name, category, isCustom, archived',
      routines: '++id, name, updatedAt',
      workouts: '++id, startedAt, status, routineId',
      sets: '++id, workoutId, exerciseId, [exerciseId+completedAt], completedAt',
      settings: 'key',
      goals: '++id, exerciseId',
      bodyLogs: '++id, &date',
      photos: '++id, date',
    });
    await v5.open();
    await v5.table('exercises').bulkAdd([
      { name: 'Plancha', category: 'core', equipment: 'bodyweight', isCustom: false, archived: 0 },
      { name: 'Paseo overhead unilateral', category: 'core', equipment: 'kettlebell', isCustom: true, archived: 0 },
      { name: 'Sentadilla', category: 'squat', equipment: 'barbell', isCustom: false, archived: 0 },
    ]);
    await v5.table('sets').bulkAdd([
      { workoutId: 1, exerciseId: 1, order: 0, type: 'working', weight: 0, reps: 60, completedAt: 5, e1rm: 0 },
      { workoutId: 1, exerciseId: 2, order: 0, type: 'working', weight: 24, reps: 20, completedAt: 6, e1rm: 40 },
      { workoutId: 1, exerciseId: 3, order: 0, type: 'working', weight: 100, reps: 5, completedAt: 7, e1rm: 116 },
    ]);
    v5.close();

    const db = new FuerzaDB(name);
    await db.open();
    const ex = await db.exercises.toArray();
    expect(ex.find((e) => e.name === 'Plancha')?.measure).toBe('time');
    expect(ex.find((e) => e.name === 'Paseo overhead unilateral')?.measure).toBe('distance');
    const sets = await db.sets.orderBy('completedAt').toArray();
    expect(sets.map((s) => s.unit)).toEqual(['s', 'm', undefined]);
    expect(sets[1].e1rm).toBeUndefined();
    expect(sets[2].e1rm).toBe(116);
    db.close();
    await Dexie.delete(name);
  });
});
