import { db } from './schema';
import type { Exercise, Workout, WorkoutSet } from './types';
import { historyCsv } from '../domain/historyExport';
import { matchImported, type HistoryParse } from '../domain/historyImport';
import { guessDefinition } from '../domain/routineImport';
import { estimate1RM } from '../domain/e1rm';
import { unitFor } from './workouts';

export async function exportHistoryCsv(): Promise<{ csv: string; workouts: number }> {
  const [workouts, sets, exercises] = await Promise.all([db.workouts.toArray(), db.sets.toArray(), db.exercises.toArray()]);
  const done = workouts.filter((w) => w.status === 'done');
  return { csv: historyCsv(done, sets, new Map(exercises.map((e) => [e.id, e]))), workouts: done.length };
}

export interface ImportPlan {
  /** Nombre en el archivo → ejercicio de la biblioteca (o nuevo). */
  mapping: { raw: string; exerciseId?: number; name: string; fuzzy: boolean; isNew: boolean; sets: number }[];
  /** Entrenamientos que ya existen (misma hora de inicio) y se saltarán. */
  duplicates: number;
}

export async function planHistoryImport(parsed: HistoryParse): Promise<ImportPlan> {
  const exercises = await db.exercises.toArray();
  const counts = new Map<string, number>();
  for (const w of parsed.workouts) for (const s of w.sets) counts.set(s.exercise, (counts.get(s.exercise) ?? 0) + 1);
  const mapping = [...counts].map(([raw, sets]) => {
    const m = matchImported(raw, exercises);
    const ex = m ? exercises.find((e) => e.id === m.id) : undefined;
    return { raw, exerciseId: ex?.id, name: ex?.name ?? guessDefinition(raw).name, fuzzy: !!m?.fuzzy, isNew: !ex, sets };
  });
  mapping.sort((a, b) => Number(a.isNew) - Number(b.isNew) || b.sets - a.sets);
  const existing = new Set((await db.workouts.toArray()).map((w) => w.startedAt));
  const duplicates = parsed.workouts.filter((w) => existing.has(w.startedAt)).length;
  return { mapping, duplicates };
}

/** Añade los entrenamientos (no borra nada). Crea los ejercicios que no existan. */
export async function importHistory(parsed: HistoryParse, plan: ImportPlan): Promise<{ workouts: number; sets: number; created: number }> {
  return db.transaction('rw', db.exercises, db.workouts, db.sets, async () => {
    const ids = new Map<string, number>();
    let created = 0;
    for (const m of plan.mapping) {
      if (m.exerciseId != null) ids.set(m.raw, m.exerciseId);
      else {
        const def = guessDefinition(m.raw);
        const unitSet = parsed.workouts.flatMap((w) => w.sets).find((s) => s.exercise === m.raw)?.unit;
        const { nameEn: _en, ...rest } = def;
        const id = await db.exercises.add({
          ...rest,
          ...(unitSet && { measure: unitSet === 's' ? 'time' : 'distance' }),
          isCustom: true,
          archived: 0,
        } as Exercise);
        ids.set(m.raw, id);
        created++;
      }
    }
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
    const existing = new Set((await db.workouts.toArray()).map((w) => w.startedAt));
    let nW = 0;
    let nS = 0;
    for (const w of parsed.workouts) {
      if (existing.has(w.startedAt)) continue;
      const order = [...new Set(w.sets.map((s) => ids.get(s.exercise)!))];
      const workoutId = await db.workouts.add({
        startedAt: w.startedAt,
        endedAt: w.endedAt ?? w.startedAt + 60 * 60_000,
        status: 'done',
        exerciseOrder: order,
        ...(w.name && { name: w.name }),
      } as Workout);
      const perEx = new Map<number, number>();
      const rows: Omit<WorkoutSet, 'id'>[] = w.sets.map((s, i) => {
        const exerciseId = ids.get(s.exercise)!;
        const n = perEx.get(exerciseId) ?? 0;
        perEx.set(exerciseId, n + 1);
        const unit = s.unit ?? unitFor(exercises.get(exerciseId));
        return {
          workoutId,
          exerciseId,
          order: n,
          type: s.type,
          weight: s.weight ?? 0,
          reps: s.reps,
          ...(s.rpe != null && { rpe: s.rpe }),
          ...(unit && { unit }),
          // Hora de cada serie: 1 min entre series para que el orden se conserve.
          completedAt: w.startedAt + (i + 1) * 60_000,
          ...(!unit && { e1rm: estimate1RM(s.weight ?? 0, s.reps, s.rpe) || undefined }),
        };
      });
      await db.sets.bulkAdd(rows as WorkoutSet[]);
      nW++;
      nS += rows.length;
    }
    return { workouts: nW, sets: nS, created };
  });
}
