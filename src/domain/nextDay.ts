import type { Routine, Workout } from '../db/types';

/**
 * Siguiente día a entrenar: el que sigue (en orden circular) al último día hecho de la rutina usada
 * más recientemente. Si nunca se usó una rutina, el primer día de la más reciente.
 */
export function nextRoutineDay(routines: Routine[], doneWorkouts: Workout[]): { routine: Routine; dayIndex: number } | undefined {
  const usable = routines.filter((r) => r.days.some((d) => d.exercises.length));
  if (!usable.length) return undefined;
  const last = [...doneWorkouts].filter((w) => w.routineId != null).sort((a, b) => b.startedAt - a.startedAt)[0];
  const routine = (last && usable.find((r) => r.id === last.routineId)) ?? [...usable].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  let i = -1;
  if (last && last.routineId === routine.id) {
    i = last.dayId ? routine.days.findIndex((d) => d.id === last.dayId) : -1;
    // Entrenamientos antiguos sin dayId: se reconoce el día por el nombre “Rutina · Día”.
    if (i < 0 && last.name) i = routine.days.findIndex((d) => last.name === `${routine.name} · ${d.name}`);
  }
  for (let k = 1; k <= routine.days.length; k++) {
    const j = (i + k) % routine.days.length;
    if (routine.days[j].exercises.length) return { routine, dayIndex: j };
  }
  return undefined;
}
