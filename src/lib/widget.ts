import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './alerts';
import type { Exercise, Workout, WorkoutSet } from '../db/types';
import { DAY_MS, isLoadSet, isWorkSet, startOfDay, startOfWeek } from '../domain/analytics';
import { roundE1RM } from '../domain/e1rm';
import { fmtNum } from './format';

// Widget de inicio de Android (FuerzaWidget.java). La app calcula los textos y se los pasa.

const Widget = registerPlugin<{ update(o: WidgetText): Promise<void> }>('Widget');

export interface WidgetText {
  week: string;
  last: string;
  extra: string;
  badge: string;
}

const dayFmt = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric' });

function when(ts: number, now: number): string {
  const d = Math.round((startOfDay(now) - startOfDay(ts)) / DAY_MS);
  return d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
}

export function widgetText(workouts: Workout[], sets: WorkoutSet[], exercises: Exercise[], now = Date.now()): WidgetText {
  const done = workouts.filter((w) => w.status === 'done').sort((a, b) => a.startedAt - b.startedAt);
  const wk = startOfWeek(now);
  const thisWeek = done.filter((w) => w.startedAt >= wk);
  const ids = new Set(thisWeek.map((w) => w.id));
  const kg = sets.filter((s) => ids.has(s.workoutId) && isLoadSet(s)).reduce((t, s) => t + (s.weight ?? 0) * s.reps!, 0);
  const n = thisWeek.length;
  const week = n
    ? `${n} ${n === 1 ? 'entrenamiento' : 'entrenamientos'} esta semana${kg ? ` · ${kg >= 10_000 ? `${fmtNum(Math.round(kg / 100) / 10)} t` : `${fmtNum(Math.round(kg))} kg`}` : ''}`
    : 'Aún no entrenas esta semana';
  const last = done.at(-1);
  const since = now - 120 * DAY_MS;
  const e1 = (['S', 'B', 'D'] as const).map((slot) => {
    const ex = exercises.find((e) => e.sbdSlot === slot && !e.archived);
    return Math.max(0, ...sets.filter((s) => s.exerciseId === ex?.id && isWorkSet(s) && !s.unit && s.completedAt! >= since).map((s) => s.e1rm ?? 0));
  });
  // Racha de semanas seguidas con entrenamiento (incluida la actual si ya entrenaste).
  const weeks = new Set(done.map((w) => startOfWeek(w.startedAt)));
  let streak = 0;
  let cur = weeks.has(wk) ? wk : startOfWeek(wk - 3 * DAY_MS);
  while (weeks.has(cur)) {
    streak++;
    cur = startOfWeek(cur - 3 * DAY_MS);
  }
  const extra = [e1.every((v) => v > 0) && `Total SBD ${fmtNum(roundE1RM(e1.reduce((a, b) => a + b, 0)))} kg`, streak >= 2 && `racha ${streak} sem.`]
    .filter(Boolean)
    .join(' · ');
  return {
    week,
    last: last ? `Último: ${last.name ?? 'Entrenamiento'} · ${when(last.startedAt, now)}` : 'Sin entrenamientos registrados',
    extra,
    badge: dayFmt.format(now),
  };
}

export async function updateWidget(text: WidgetText): Promise<void> {
  if (!isNativeApp) return;
  try {
    await Widget.update(text);
  } catch {
    /* versión sin widget */
  }
}
