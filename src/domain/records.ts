import type { WorkoutSet } from '../db/types';
import { isLoadSet, isWorkSet } from './analytics';

// Récords al momento: ¿esta serie supera todo lo anterior de ese ejercicio?

export type PrHit =
  | { kind: 'e1rm'; value: number; previous: number }
  | { kind: 'rm'; reps: RmReps; value: number; previous: number }
  /** Tiempo (s) o distancia (m) más larga con al menos ese peso. */
  | { kind: 'measure'; unit: 's' | 'm'; value: number; previous: number; weight: number };

/** Rangos de repeticiones con récord propio. */
export const RM_REPS = [1, 2, 3, 5, 8, 10] as const;
export type RmReps = (typeof RM_REPS)[number];

/**
 * Compara una serie completada con las anteriores del mismo ejercicio (`prior`, sin incluirla).
 * Sin historial previo no hay récord (la primera vez no cuenta).
 */
export function detectPRs(set: WorkoutSet, prior: WorkoutSet[]): PrHit[] {
  if (set.unit) return detectMeasurePR(set, prior);
  if (!isWorkSet(set) || set.weight == null || set.weight <= 0) return [];
  const before = prior.filter((s) => s.id !== set.id && isLoadSet(s) && (s.weight ?? 0) > 0);
  if (!before.length) return [];
  const hits: PrHit[] = [];

  const prevE1 = Math.max(...before.map((s) => s.e1rm ?? 0));
  if (set.e1rm != null && prevE1 > 0 && set.e1rm > prevE1 + 0.01) hits.push({ kind: 'e1rm', value: set.e1rm, previous: prevE1 });

  for (const n of RM_REPS) {
    if ((set.reps ?? 0) < n) continue;
    const withN = before.filter((s) => (s.reps ?? 0) >= n).map((s) => s.weight!);
    if (!withN.length) continue;
    const prev = Math.max(...withN);
    if (set.weight > prev) hits.push({ kind: 'rm', reps: n, value: set.weight, previous: prev });
  }
  return hits;
}

/** Por tiempo o distancia: récord si dura/llega más lejos que antes con al menos el mismo peso. */
function detectMeasurePR(set: WorkoutSet, prior: WorkoutSet[]): PrHit[] {
  if (!isWorkSet(set) || !set.unit) return [];
  const w = set.weight ?? 0;
  const comparable = prior.filter((s) => s.id !== set.id && isWorkSet(s) && s.unit === set.unit && (s.weight ?? 0) >= w);
  if (!comparable.length) return [];
  const prev = Math.max(...comparable.map((s) => s.reps!));
  return set.reps! > prev ? [{ kind: 'measure', unit: set.unit, value: set.reps!, previous: prev, weight: w }] : [];
}

/** 95 s → "1:35"; metros tal cual. */
export function fmtMeasure(value: number, unit: 's' | 'm'): string {
  if (unit === 'm') return `${value.toLocaleString('es')} m`;
  if (value < 60) return `${value} s`;
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')} min`;
}

export function describePR(h: PrHit): string {
  const f = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 1 });
  if (h.kind === 'measure') {
    const what = h.unit === 's' ? 'Récord de tiempo' : 'Récord de distancia';
    return `${what}: ${fmtMeasure(h.value, h.unit)}${h.weight > 0 ? ` con ${f(h.weight)} kg` : ''} (antes ${fmtMeasure(h.previous, h.unit)})`;
  }
  return h.kind === 'e1rm'
    ? `e1RM ${f(Math.round(h.value * 2) / 2)} kg (antes ${f(Math.round(h.previous * 2) / 2)})`
    : `${h.reps}RM ${f(h.value)} kg (antes ${f(h.previous)})`;
}

/** Texto compacto: agrupa los RM batidos con el mismo peso (“Récord de 1, 3 y 5 reps: 140 kg”). */
export function describePRs(hits: PrHit[]): string[] {
  const f = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 1 });
  const out: string[] = [];
  const e1 = hits.find((h) => h.kind === 'e1rm');
  if (e1) out.push(describePR(e1));
  for (const h of hits) if (h.kind === 'measure') out.push(describePR(h));
  const byWeight = new Map<number, { reps: number[]; previous: number }>();
  for (const h of hits) {
    if (h.kind !== 'rm') continue;
    const g = byWeight.get(h.value) ?? { reps: [], previous: h.previous };
    g.reps.push(h.reps);
    g.previous = Math.max(g.previous, h.previous);
    byWeight.set(h.value, g);
  }
  for (const [w, g] of byWeight) {
    const list = g.reps.length > 1 ? `${g.reps.slice(0, -1).join(', ')} y ${g.reps.at(-1)}` : String(g.reps[0]);
    out.push(`Récord de ${list} ${g.reps.length === 1 && g.reps[0] === 1 ? 'rep' : 'reps'}: ${f(w)} kg (antes ${f(g.previous)})`);
  }
  return out;
}

/**
 * Récords de un entrenamiento agrupados por ejercicio: para cada tipo (e1RM, 1/3/5RM) el mejor
 * valor del día frente a lo que había antes de empezar (`before` = historial previo).
 */
export function workoutRecordSummary(workoutSets: WorkoutSet[], before: WorkoutSet[]): { exerciseId: number; hits: PrHit[] }[] {
  const out = new Map<number, Map<string, PrHit>>();
  for (const s of workoutSets) {
    if (s.completedAt == null) continue;
    const hits = detectPRs(s, before.filter((h) => h.exerciseId === s.exerciseId));
    for (const h of hits) {
      const key = h.kind === 'e1rm' ? 'e1rm' : h.kind === 'measure' ? 'measure' : `rm${h.reps}`;
      const m = out.get(s.exerciseId) ?? new Map<string, PrHit>();
      const cur = m.get(key);
      if (!cur || h.value > cur.value) m.set(key, h);
      out.set(s.exerciseId, m);
    }
  }
  return [...out].map(([exerciseId, m]) => ({ exerciseId, hits: [...m.values()] }));
}
