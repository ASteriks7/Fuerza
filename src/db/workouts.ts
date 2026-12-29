import Dexie from 'dexie';
import { db } from './schema';
import type { Exercise, SetType, Workout, WorkoutSet } from './types';
import { roundToIncrement } from '../domain/load';
import { getSettings } from './settings';

/** Unidad desnormalizada en la serie para ejercicios por tiempo o distancia. */
export function unitFor(ex: Pick<Exercise, 'measure'> | undefined): WorkoutSet['unit'] {
  return ex?.measure === 'time' ? 's' : ex?.measure === 'distance' ? 'm' : undefined;
}
import { estimate1RM } from '../domain/e1rm';
import { detectPRs, type PrHit } from '../domain/records';

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first();
}

export async function startEmptyWorkout(): Promise<number> {
  const existing = await getActiveWorkout();
  if (existing) return existing.id;
  return db.workouts.add({
    startedAt: Date.now(),
    status: 'active',
    exerciseOrder: [],
  });
}

/**
 * Series completadas de la sesión más reciente (anterior a `excludeWorkoutId`)
 * en la que se hizo este ejercicio, ordenadas por `order`.
 */
export async function getPreviousSets(
  exerciseId: number,
  excludeWorkoutId?: number,
): Promise<WorkoutSet[]> {
  // Las sesiones de descarga no sirven de referencia (pesos y series reducidos a propósito).
  const deloadIds = new Set(await db.workouts.filter((w) => !!w.deload).primaryKeys());
  const latest = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((s) => s.workoutId !== excludeWorkoutId && !deloadIds.has(s.workoutId))
    .first();
  if (!latest) return [];
  const sets = await db.sets.where('workoutId').equals(latest.workoutId).toArray();
  return sets
    .filter((s) => s.exerciseId === exerciseId && s.completedAt != null)
    .sort((a, b) => a.order - b.order);
}

/**
 * Últimas `n` sesiones (completadas, sin descargas) de un ejercicio, la más reciente primero.
 * Cada sesión son sus series ordenadas.
 */
export async function getRecentSessions(exerciseId: number, excludeWorkoutId?: number, n = 6): Promise<WorkoutSet[][]> {
  const deloadIds = new Set(await db.workouts.filter((w) => !!w.deload).primaryKeys());
  const recent = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((s) => s.workoutId !== excludeWorkoutId && !deloadIds.has(s.workoutId))
    .limit(n * 15)
    .toArray();
  const order: number[] = [];
  const by = new Map<number, WorkoutSet[]>();
  for (const s of recent) {
    if (!by.has(s.workoutId)) {
      if (order.length >= n) continue;
      order.push(s.workoutId);
      by.set(s.workoutId, []);
    }
    by.get(s.workoutId)!.push(s);
  }
  return order.map((w) => by.get(w)!.sort((a, b) => a.order - b.order));
}

export async function addExerciseToWorkout(workoutId: number, exerciseId: number): Promise<void> {
  const previous = await getPreviousSets(exerciseId, workoutId);
  const unit = unitFor(await db.exercises.get(exerciseId));
  await db.transaction('rw', db.workouts, db.sets, async () => {
    const workout = await db.workouts.get(workoutId);
    if (!workout || workout.exerciseOrder.includes(exerciseId)) return;
    await db.workouts.update(workoutId, {
      exerciseOrder: [...workout.exerciseOrder, exerciseId],
    });
    // Replica la estructura de la última sesión (tipos de serie) con valores vacíos:
    // los valores anteriores aparecen como placeholder y ✓ los acepta en un toque.
    const types: SetType[] = previous.length ? previous.map((s) => s.type) : ['working'];
    await db.sets.bulkAdd(
      types.map((type, i) => ({ workoutId, exerciseId, order: i, type, ...(unit && { unit }) })),
    );
  });
}

export async function addSet(workoutId: number, exerciseId: number): Promise<void> {
  const sets = await setsFor(workoutId, exerciseId);
  const last = sets.at(-1);
  // Después de un Top Set lo habitual es un back-off.
  const type: SetType = !last ? 'working' : last.type === 'top' ? 'backoff' : last.type;
  const unit = last?.unit ?? unitFor(await db.exercises.get(exerciseId));
  // Un drop set baja ~20 % el peso de la serie anterior.
  let weight = last?.weight;
  if (type === 'drop' && weight) weight = roundToIncrement(weight * 0.8, (await getSettings()).loadIncrement);
  await db.sets.add({
    workoutId,
    exerciseId,
    order: last ? last.order + 1 : 0,
    type,
    // Peso y reps se copian; el RPE no (es subjetivo y hay que registrarlo serie a serie).
    weight,
    reps: last?.reps,
    ...(unit && { unit }),
  });
}

export async function updateSet(id: number, patch: Partial<WorkoutSet>): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const current = await db.sets.get(id);
    if (!current) return;
    const next = { ...current, ...patch };
    const e1rm = next.completedAt && !next.unit ? estimate1RM(next.weight, next.reps, next.rpe) : undefined;
    await db.sets.update(id, { ...patch, e1rm });
  });
}

/**
 * Completa la serie. Peso y reps vacíos se rellenan con `fallback`
 * (la serie equivalente de la última sesión). El RPE NO se copia: es subjetivo
 * y copiarlo falsearía el e1RM. Devuelve false si faltan datos.
 */
export async function completeSet(
  set: WorkoutSet,
  exercise: Exercise | undefined,
  fallback?: Pick<WorkoutSet, 'weight' | 'reps'>,
): Promise<boolean> {
  const weight = set.weight ?? fallback?.weight ?? (exercise?.equipment === 'bodyweight' || set.unit ? 0 : undefined);
  const reps = set.reps ?? fallback?.reps;
  const rpe = set.rpe;
  if (weight == null || reps == null || reps <= 0) return false;
  await db.sets.update(set.id, {
    weight,
    reps,
    rpe,
    completedAt: Date.now(),
    e1rm: set.unit ? undefined : estimate1RM(weight, reps, rpe),
  });
  return true;
}

/** Récords que consigue una serie ya completada frente a todo lo anterior de ese ejercicio. */
export async function prsForSet(setId: number): Promise<PrHit[]> {
  const set = await db.sets.get(setId);
  if (!set?.completedAt) return [];
  const prior = await db.sets
    .where('[exerciseId+completedAt]')
    .between([set.exerciseId, Dexie.minKey], [set.exerciseId, set.completedAt], true, false)
    .toArray();
  return detectPRs(set, prior);
}

export async function uncompleteSet(id: number): Promise<void> {
  await db.sets.update(id, { completedAt: undefined, e1rm: undefined });
}

export async function deleteSet(id: number): Promise<void> {
  await db.sets.delete(id);
}

export async function removeExercise(workoutId: number, exerciseId: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, async () => {
    const workout = await db.workouts.get(workoutId);
    if (!workout) return;
    const exerciseOrder = workout.exerciseOrder.filter((id) => id !== exerciseId);
    await db.workouts.update(workoutId, { exerciseOrder, supersets: normalizeSupersets(exerciseOrder, workout.supersets ?? {}) });
    const ids = (await setsFor(workoutId, exerciseId)).map((s) => s.id);
    await db.sets.bulkDelete(ids);
  });
}

/**
 * Une el ejercicio con el siguiente en una superserie (o lo separa si ya estaban unidos).
 * Las letras se reasignan en orden (A, B, C…) para que siempre sean consecutivas.
 */
export async function toggleSupersetWithNext(workoutId: number, exerciseId: number): Promise<void> {
  const workout = await db.workouts.get(workoutId);
  if (!workout) return;
  const order = workout.exerciseOrder;
  const i = order.indexOf(exerciseId);
  const next = order[i + 1];
  if (i < 0 || next == null) return;
  const groups = { ...(workout.supersets ?? {}) };
  const g = groups[exerciseId];
  if (g && groups[next] === g) {
    // Separar: el siguiente (y los que le siguen en el grupo) pasan a un grupo propio.
    let j = i + 1;
    const fresh = `_${Date.now()}`;
    while (j < order.length && groups[order[j]] === g) groups[order[j++]] = fresh;
  } else {
    const label = g ?? groups[next] ?? `_${Date.now()}`;
    groups[exerciseId] = label;
    // Si el siguiente ya estaba en un grupo, se une el grupo entero.
    const old = groups[next];
    for (const id of order) if (old && groups[id] === old) groups[id] = label;
    groups[next] = label;
  }
  await db.workouts.update(workoutId, { supersets: normalizeSupersets(order, groups) });
}

/** Deja solo grupos de 2+ ejercicios seguidos y los nombra A, B, C… en orden de aparición. */
export function normalizeSupersets(order: number[], groups: Record<number, string>): Record<number, string> | undefined {
  const out: Record<number, string> = {};
  let letter = 0;
  for (let i = 0; i < order.length; ) {
    const g = groups[order[i]];
    let j = i + 1;
    while (g && j < order.length && groups[order[j]] === g) j++;
    if (g && j - i >= 2) {
      const name = String.fromCharCode(65 + letter++);
      for (let k = i; k < j; k++) out[order[k]] = name;
    }
    i = j;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Guarda (o borra, si viene vacía) la nota de un ejercicio en la sesión. */
export async function setExerciseNote(workoutId: number, exerciseId: number, note: string | undefined): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(workoutId);
    if (!w) return;
    const notes = { ...(w.exerciseNotes ?? {}) };
    if (note) notes[exerciseId] = note;
    else delete notes[exerciseId];
    await db.workouts.update(workoutId, { exerciseNotes: Object.keys(notes).length ? notes : undefined });
  });
}

/**
 * Reemplaza un ejercicio de la sesión por otro.
 * - Sin series hechas: se cambia en su lugar y conserva series pendientes, descanso, nota y superserie.
 * - Con series hechas: esas quedan en el ejercicio original y el nuevo se inserta justo después con
 *   las series pendientes.
 * El peso de las series que pasan al nuevo se borra (no es comparable) y se guardan reps, tipo y objetivo.
 * Devuelve false si el nuevo ya está en la sesión.
 */
export async function replaceExerciseInWorkout(workoutId: number, oldId: number, newId: number): Promise<boolean> {
  return db.transaction('rw', db.workouts, db.sets, db.exercises, async () => {
    const w = await db.workouts.get(workoutId);
    if (!w || oldId === newId || w.exerciseOrder.includes(newId)) return false;
    const unit = unitFor(await db.exercises.get(newId));
    const sets = await setsFor(workoutId, oldId);
    const done = sets.filter((s) => s.completedAt != null);
    const pending = sets.filter((s) => s.completedAt == null);
    const moveKey = <T>(rec: Record<number, T> | undefined, keep: boolean): Record<number, T> | undefined => {
      if (!rec || rec[oldId] === undefined) return rec;
      const out = { ...rec, [newId]: rec[oldId] };
      if (!keep) delete out[oldId];
      return out;
    };
    const order = [...w.exerciseOrder];
    const i = order.indexOf(oldId);
    if (done.length === 0) order[i] = newId;
    else order.splice(i + 1, 0, newId);
    // Si no hay pendientes y ya hizo series, el nuevo empieza con las mismas series vacías.
    const toMove = pending.length ? pending : done.map((s) => ({ ...s, id: undefined as unknown as number }));
    let n = 0;
    for (const s of toMove.sort((a, b) => a.order - b.order)) {
      const patch: Partial<WorkoutSet> = { exerciseId: newId, order: n++, weight: undefined, completedAt: undefined, e1rm: undefined, rpe: undefined };
      if (unit) patch.unit = unit;
      if (s.id) {
        await db.sets.update(s.id, patch);
        if (!unit) await db.sets.where('id').equals(s.id).modify((x) => void delete x.unit);
      } else {
        const { id: _drop, ...rest } = s;
        const row = { ...rest, ...patch } as Omit<WorkoutSet, 'id'>;
        if (!unit) delete row.unit;
        await db.sets.add(row as WorkoutSet);
      }
    }
    const keep = done.length > 0;
    let supersets = w.supersets;
    if (supersets?.[oldId] && !keep) supersets = moveKey(supersets, false);
    await db.workouts.update(workoutId, {
      exerciseOrder: order,
      restByExercise: moveKey(w.restByExercise, keep),
      exerciseNotes: moveKey(w.exerciseNotes, keep),
      supersets: normalizeSupersets(order, supersets ?? {}),
    });
    return true;
  });
}

export async function moveExercise(workoutId: number, exerciseId: number, dir: -1 | 1): Promise<void> {
  const workout = await db.workouts.get(workoutId);
  if (!workout) return;
  const order = [...workout.exerciseOrder];
  const i = order.indexOf(exerciseId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return;
  [order[i], order[j]] = [order[j], order[i]];
  await db.workouts.update(workoutId, { exerciseOrder: order, supersets: normalizeSupersets(order, workout.supersets ?? {}) });
}

/** Termina la sesión: descarta series sin completar y ejercicios vacíos. */
export async function finishWorkout(workoutId: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, async () => {
    const workout = await db.workouts.get(workoutId);
    if (!workout) return;
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    await db.sets.bulkDelete(sets.filter((s) => s.completedAt == null).map((s) => s.id));
    const withSets = new Set(sets.filter((s) => s.completedAt != null).map((s) => s.exerciseId));
    await db.workouts.update(workoutId, {
      status: 'done',
      endedAt: Date.now(),
      exerciseOrder: workout.exerciseOrder.filter((id) => withSets.has(id)),
    });
  });
}

export async function deleteWorkout(workoutId: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.sets, async () => {
    await db.sets.where('workoutId').equals(workoutId).delete();
    await db.workouts.delete(workoutId);
  });
}

async function setsFor(workoutId: number, exerciseId: number): Promise<WorkoutSet[]> {
  const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
  return sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.order - b.order);
}
