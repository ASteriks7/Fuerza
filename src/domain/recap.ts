import type { Exercise, Muscle, Workout, WorkoutSet } from '../db/types';
import { isLoadSet, isWorkSet, startOfDay, startOfWeek, DAY_MS } from './analytics';
import { muscleSetsFromWorkoutSets } from './muscles';
import { workoutRecordSummary } from './records';

// Resumen de un mes y mapa de actividad del año (puros).

export interface MonthRecap {
  year: number;
  month: number;
  workouts: number;
  sets: number;
  reps: number;
  tonnage: number;
  minutes: number;
  /** Días distintos entrenados. */
  days: number;
  records: number;
  topExercise?: { id: number; sets: number };
  topMuscle?: { muscle: Muscle; sets: number };
  /** Mejor e1RM del mes por ejercicio SBD. */
  bestLifts: { id: number; e1rm: number }[];
  /** Mismo cálculo del mes anterior, para comparar. */
  prev?: { workouts: number; sets: number; tonnage: number };
  /** Semanas seguidas entrenando hasta el final del mes. */
  streakWeeks: number;
}

function monthBounds(year: number, month: number) {
  return { from: new Date(year, month, 1).getTime(), to: new Date(year, month + 1, 1).getTime() };
}

function basic(workouts: Workout[], sets: WorkoutSet[], from: number, to: number) {
  const ws = workouts.filter((w) => w.status === 'done' && w.startedAt >= from && w.startedAt < to);
  const ids = new Set(ws.map((w) => w.id));
  const ss = sets.filter((s) => ids.has(s.workoutId) && isWorkSet(s));
  return {
    ws,
    ss,
    workouts: ws.length,
    sets: ss.length,
    tonnage: Math.round(ss.filter(isLoadSet).reduce((t, s) => t + (s.weight ?? 0) * s.reps!, 0)),
  };
}

export function monthRecap(year: number, month: number, workouts: Workout[], sets: WorkoutSet[], exercises: Exercise[]): MonthRecap {
  const { from, to } = monthBounds(year, month);
  const cur = basic(workouts, sets, from, to);
  const p = monthBounds(year, month - 1);
  const prevB = basic(workouts, sets, p.from, p.to);
  const byId = new Map(exercises.map((e) => [e.id, e]));

  const perEx = new Map<number, number>();
  for (const s of cur.ss) perEx.set(s.exerciseId, (perEx.get(s.exerciseId) ?? 0) + 1);
  const top = [...perEx].sort((a, b) => b[1] - a[1])[0];

  const muscles = muscleSetsFromWorkoutSets(cur.ss, byId);
  const topM = [...muscles].sort((a, b) => b[1] - a[1])[0];

  const before = sets.filter((s) => s.completedAt != null && s.completedAt < from);
  const records = workoutRecordSummary(
    cur.ss.filter((s) => !s.unit),
    before,
  ).reduce((t, r) => t + r.hits.filter((h) => h.kind !== 'e1rm').length, 0);

  const bestLifts: MonthRecap['bestLifts'] = [];
  for (const slot of ['S', 'B', 'D'] as const) {
    const ex = exercises.find((e) => e.sbdSlot === slot && !e.archived);
    if (!ex) continue;
    const e1 = Math.max(0, ...cur.ss.filter((s) => s.exerciseId === ex.id).map((s) => s.e1rm ?? 0));
    if (e1) bestLifts.push({ id: ex.id, e1rm: e1 });
  }

  // Racha: semanas consecutivas con al menos un entrenamiento, terminando en la última semana del mes.
  const weeks = new Set(workouts.filter((w) => w.status === 'done' && w.startedAt < to).map((w) => startOfWeek(w.startedAt)));
  let streak = 0;
  let wk = startOfWeek(Math.min(to - 1, Date.now()));
  // La última semana del mes puede estar recién empezando: si no tiene entrenamientos, se mira la anterior.
  if (!weeks.has(wk)) wk = startOfWeek(wk - 3 * DAY_MS);
  for (; weeks.has(wk); wk = startOfWeek(wk - 3 * DAY_MS)) streak++;

  return {
    year,
    month,
    workouts: cur.workouts,
    sets: cur.sets,
    reps: cur.ss.filter(isLoadSet).reduce((t, s) => t + s.reps!, 0),
    tonnage: cur.tonnage,
    minutes: Math.round(cur.ws.reduce((t, w) => t + (w.endedAt ? Math.min(w.endedAt - w.startedAt, 4 * 3600_000) : 0), 0) / 60_000),
    days: new Set(cur.ws.map((w) => startOfDay(w.startedAt))).size,
    records,
    ...(top && { topExercise: { id: top[0], sets: top[1] } }),
    ...(topM && topM[1] > 0 && { topMuscle: { muscle: topM[0], sets: topM[1] } }),
    bestLifts,
    ...(prevB.workouts > 0 && { prev: { workouts: prevB.workouts, sets: prevB.sets, tonnage: prevB.tonnage } }),
    streakWeeks: streak,
  };
}

export interface HeatDay {
  date: number;
  sets: number;
}

/**
 * Mapa de actividad: `weeks` columnas (lunes a domingo) que terminan en la semana de `now`.
 * Cada celda es un día con sus series efectivas (null = día futuro).
 */
export function activityHeatmap(sets: WorkoutSet[], weeks = 53, now = Date.now()): (HeatDay | null)[][] {
  const perDay = new Map<number, number>();
  for (const s of sets) if (isWorkSet(s)) perDay.set(startOfDay(s.completedAt!), (perDay.get(startOfDay(s.completedAt!)) ?? 0) + 1);
  const today = startOfDay(now);
  const lastMonday = startOfWeek(now);
  const cols: (HeatDay | null)[][] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const col: (HeatDay | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(lastMonday);
      day.setDate(day.getDate() - w * 7 + d);
      const ts = day.getTime();
      col.push(ts > today ? null : { date: ts, sets: perDay.get(ts) ?? 0 });
    }
    cols.push(col);
  }
  return cols;
}

/** Nivel 0-4 de una celda según las series del día. */
export function heatLevel(sets: number): 0 | 1 | 2 | 3 | 4 {
  if (sets <= 0) return 0;
  if (sets < 8) return 1;
  if (sets < 16) return 2;
  if (sets < 24) return 3;
  return 4;
}
