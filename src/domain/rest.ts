import type { SetType, WorkoutSet } from '../db/types';

export interface RestContext {
  /** Series del mismo ejercicio en la sesión (cualquier orden). */
  exerciseSets: WorkoutSet[];
  /** Orden de los ejercicios de la sesión y sus superseries. */
  exerciseOrder: number[];
  supersets?: Record<number, string>;
  /** Series de toda la sesión (para saber si a otro ejercicio de la superserie le quedan series). */
  workoutSets: WorkoutSet[];
  /** Descanso de la rutina para este ejercicio (s). */
  restSec?: number;
  restWorkingSec: number;
  restWarmupSec: number;
  restMiniSec: number;
}

export interface RestPlan {
  /** 0 = sin temporizador. */
  seconds: number;
  reason: 'drop' | 'mini' | 'superset' | 'warmup' | 'normal';
}

const MINI: SetType[] = ['restpause', 'cluster'];

/**
 * Descanso tras completar `set`:
 *  - si la siguiente serie del ejercicio es un drop set → sin descanso;
 *  - si es rest-pause o cluster → mini descanso;
 *  - en superserie, si a otro ejercicio posterior del grupo le quedan series → sin descanso (pasa al siguiente);
 *  - si no, el descanso normal (calentamiento o efectiva / el de la rutina).
 */
export function restAfter(set: WorkoutSet, ctx: RestContext): RestPlan {
  const next = ctx.exerciseSets.filter((s) => s.order > set.order).sort((a, b) => a.order - b.order)[0];
  if (next?.type === 'drop') return { seconds: 0, reason: 'drop' };
  if (next && MINI.includes(next.type)) return { seconds: ctx.restMiniSec, reason: 'mini' };

  const group = ctx.supersets?.[set.exerciseId];
  if (group) {
    const members = ctx.exerciseOrder.filter((id) => ctx.supersets![id] === group);
    const after = members.slice(members.indexOf(set.exerciseId) + 1);
    const pendingAfter = after.some((id) => ctx.workoutSets.some((s) => s.exerciseId === id && s.completedAt == null));
    if (pendingAfter) return { seconds: 0, reason: 'superset' };
  }

  if (set.type === 'warmup') return { seconds: ctx.restWarmupSec, reason: 'warmup' };
  return { seconds: ctx.restSec ?? ctx.restWorkingSec, reason: 'normal' };
}

/** Siguiente ejercicio de la superserie al que pasar (el primero posterior del grupo con series pendientes). */
export function nextInSuperset(exerciseId: number, ctx: Pick<RestContext, 'exerciseOrder' | 'supersets' | 'workoutSets'>): number | undefined {
  const group = ctx.supersets?.[exerciseId];
  if (!group) return undefined;
  const members = ctx.exerciseOrder.filter((id) => ctx.supersets![id] === group);
  const rotated = [...members.slice(members.indexOf(exerciseId) + 1), ...members.slice(0, members.indexOf(exerciseId))];
  return rotated.find((id) => ctx.workoutSets.some((s) => s.exerciseId === id && s.completedAt == null));
}
