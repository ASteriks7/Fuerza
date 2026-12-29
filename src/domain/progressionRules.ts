import type { ProgressionKind, ProgressionRule, WorkoutSet } from '../db/types';
import { roundToIncrement } from './load';
import { suggestNext, type Suggestion } from './progression';

// Reglas de progresión por ejercicio. Trabajan con las últimas sesiones (la más reciente primero).

export const RULE_LABELS: Record<ProgressionKind, { label: string; hint: string }> = {
  auto: { label: 'Automática', hint: 'Según reps completadas y RPE. Los básicos de pierna suben el doble si fue fácil.' },
  linear: { label: 'Lineal', hint: 'Mismas reps cada sesión. Si las completas todas, sube el peso.' },
  double: { label: 'Doble progresión', hint: 'Rango de reps (p. ej. 8-12): suma reps hasta el tope en todas las series y entonces sube el peso.' },
  volume: { label: 'Por volumen', hint: 'Suma una serie cada vez que completas el tope de reps; al llegar al máximo de series, sube el peso y vuelve a las series base.' },
  amrap: { label: 'AMRAP', hint: 'La última serie va a máximas reps: si llega al tope sube el peso, si no llega al mínimo baja.' },
  bilbo: {
    label: 'Bilbo',
    hint: 'Una sola serie a máximas reps, empezando cerca del 50 % de tu 1RM. Sube el peso cada sesión mientras llegues al mínimo de reps (15); cuando no llegues, empieza un ciclo nuevo un poco más pesado que el anterior.',
  },
  manual: { label: 'Manual', hint: 'Sin sugerencias de carga para este ejercicio.' },
};

export const RULE_DEFAULTS: Required<Omit<ProgressionRule, 'kind' | 'increment' | 'maxRpe'>> = {
  low: 8,
  high: 12,
  sets: 3,
  maxSets: 5,
  fails: 3,
  deloadPct: 10,
};

export interface RuleSuggestion extends Suggestion {
  /** Series principales sugeridas (solo progresión por volumen). */
  sets?: number;
  rule: ProgressionKind;
}

/** Mínimo de reps del método Bilbo para seguir subiendo. */
export const BILBO_MIN_REPS = 15;

interface Ctx {
  /** Últimas sesiones del ejercicio, la más reciente primero (sin descargas). */
  sessions: WorkoutSet[][];
  increment: number;
  plannedReps?: number;
  targetRpe?: number;
  bigLift?: boolean;
  unit?: 's' | 'm';
}

const fmt = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 2 });

/** Series principales de una sesión: completadas, no calentamiento ni mini-series, al peso más alto. */
function mainSets(session: WorkoutSet[]): WorkoutSet[] {
  const work = session.filter(
    (s) => s.completedAt != null && s.type !== 'warmup' && s.type !== 'drop' && s.type !== 'restpause' && s.type !== 'cluster' && (s.reps ?? 0) > 0,
  );
  if (!work.length) return [];
  const top = Math.max(...work.map((s) => s.weight ?? 0));
  return work.filter((s) => (s.weight ?? 0) === top).sort((a, b) => a.order - b.order);
}

/** ¿La sesión cumplió la regla? (todas las series al objetivo y sin pasar del RPE tope). */
function sessionHit(main: WorkoutSet[], reps: number, maxRpe?: number): boolean {
  if (!main.length) return false;
  const repsOk = main.every((s) => (s.reps ?? 0) >= reps);
  const rpeOk = maxRpe == null || main.every((s) => s.rpe == null || s.rpe <= maxRpe);
  return repsOk && rpeOk;
}

/** Sesiones seguidas (desde la última) al mismo peso que no cumplieron. */
function consecutiveFails(sessions: WorkoutSet[][], reps: number, maxRpe?: number): number {
  const weight = mainSets(sessions[0] ?? [])[0]?.weight;
  let n = 0;
  for (const s of sessions) {
    const main = mainSets(s);
    if (!main.length || main[0].weight !== weight || sessionHit(main, reps, maxRpe)) break;
    n++;
  }
  return n;
}

export function suggestByRule(rule: ProgressionRule | undefined, ctx: Ctx): RuleSuggestion | undefined {
  const kind = rule?.kind ?? 'auto';
  if (kind === 'manual') return undefined;
  const last = ctx.sessions[0] ?? [];
  const inc = rule?.increment ?? ctx.increment;

  if (kind === 'auto') {
    const s = suggestNext(last, { increment: inc, plannedReps: ctx.plannedReps, targetRpe: ctx.targetRpe, bigLift: ctx.bigLift, unit: ctx.unit });
    return s && { ...s, rule: 'auto' };
  }

  const main = mainSets(last);
  if (!main.length) return undefined;
  const top = main[0].weight ?? 0;
  const low = rule?.low ?? RULE_DEFAULTS.low;
  const high = Math.max(rule?.high ?? RULE_DEFAULTS.high, low);
  const failsLimit = rule?.fails ?? RULE_DEFAULTS.fails;
  const deloadPct = rule?.deloadPct ?? RULE_DEFAULTS.deloadPct;
  const maxRpe = rule?.maxRpe;
  const up = (reps: number, reason: string, sets?: number): RuleSuggestion => {
    const weight = roundToIncrement(top + inc, inc);
    return { weight, reps, delta: weight - top, kind: 'up', reason, sets, rule: kind };
  };
  const same = (reps: number, reason: string, sets?: number): RuleSuggestion => ({ weight: top, reps, delta: 0, kind: 'same', reason, sets, rule: kind });
  const deload = (reps: number, reason: string, sets?: number): RuleSuggestion => {
    const weight = roundToIncrement(top * (1 - deloadPct / 100), inc);
    return { weight, reps, delta: weight - top, kind: 'down', reason, sets, rule: kind };
  };
  const rpeNote = maxRpe != null ? ` (RPE ≤ ${fmt(maxRpe)})` : '';

  switch (kind) {
    case 'linear': {
      const reps = ctx.plannedReps ?? Math.max(...main.map((s) => s.reps!));
      if (sessionHit(main, reps, maxRpe)) return up(reps, `Completaste ${main.length}×${reps}${rpeNote}: sube ${fmt(inc)} kg.`);
      const fails = consecutiveFails(ctx.sessions, reps, maxRpe);
      if (fails >= failsLimit) return deload(reps, `${fails} sesiones sin completar ${main.length}×${reps}: descarga un ${deloadPct} % y vuelve a subir.`);
      return same(reps, `Repite ${fmt(top)} kg hasta completar ${main.length}×${reps}${rpeNote} (${fails}/${failsLimit} intentos).`);
    }
    case 'double': {
      if (sessionHit(main, high, maxRpe)) return up(low, `Todas las series llegaron a ${high} reps${rpeNote}: sube ${fmt(inc)} kg y vuelve a ${low}.`);
      const minReps = Math.min(...main.map((s) => s.reps!));
      if (minReps < low) {
        const fails = consecutiveFails(ctx.sessions, low, maxRpe);
        if (fails >= failsLimit) return deload(low, `${fails} sesiones por debajo de ${low} reps: descarga un ${deloadPct} %.`);
        return same(low, `Por debajo del rango: repite el peso y busca ${low} reps en todas las series.`);
      }
      const target = Math.min(high, minReps + 1);
      return same(target, `Dentro del rango ${low}-${high}: busca ${target} reps en todas las series antes de subir.`);
    }
    case 'volume': {
      const base = rule?.sets ?? RULE_DEFAULTS.sets;
      const maxSets = Math.max(rule?.maxSets ?? RULE_DEFAULTS.maxSets, base);
      const n = main.length;
      if (!sessionHit(main, high, maxRpe)) {
        const fails = consecutiveFails(ctx.sessions, high, maxRpe);
        if (fails >= failsLimit) return deload(high, `${fails} sesiones sin completar: descarga un ${deloadPct} % y vuelve a ${base} series.`, base);
        return same(high, `Completa ${n}×${high}${rpeNote} antes de sumar series.`, n);
      }
      if (n < maxSets) return same(high, `Completaste ${n}×${high}: suma una serie (${n + 1} de ${maxSets}).`, n + 1);
      return up(high, `Llegaste a ${maxSets}×${high}: sube ${fmt(inc)} kg y vuelve a ${base} series.`, base);
    }
    case 'bilbo': {
      // Una sola serie: la de más reps de la sesión al peso más alto.
      const set = main.reduce((b, s) => (s.reps! > b.reps! ? s : b));
      const r = set.reps!;
      const min = rule?.low ?? BILBO_MIN_REPS;
      if (r >= min) return up(min, `Bilbo: ${r} reps (≥ ${min}). Sube ${fmt(inc)} kg y vuelve a hacer una serie a máximas reps.`, 1);
      // Bajó del mínimo: ciclo nuevo desde el peso con que empezó el ciclo actual + 2 subidas.
      let start = top;
      for (const s of ctx.sessions.slice(1)) {
        const w = mainSets(s)[0]?.weight;
        if (w == null || w > start) break;
        start = w;
      }
      const weight = roundToIncrement(start + 2 * inc, inc);
      return {
        weight,
        reps: min,
        delta: weight - top,
        kind: weight < top ? 'down' : 'same',
        reason: `Bilbo: ${r} reps (< ${min}). Ciclo nuevo desde ${fmt(weight)} kg (inicio anterior ${fmt(start)} kg + ${fmt(2 * inc)} kg).`,
        sets: 1,
        rule: kind,
      };
    }
    case 'amrap': {
      const amrap = main.at(-1)!;
      const r = amrap.reps!;
      if (r >= high + 3) {
        const weight = roundToIncrement(top + inc * 2, inc);
        return { weight, reps: low, delta: weight - top, kind: 'up', reason: `AMRAP de ${r} reps (≥ ${high + 3}): sube el doble, ${fmt(weight - top)} kg.`, rule: kind };
      }
      if (r >= high) return up(low, `AMRAP de ${r} reps (≥ ${high}): sube ${fmt(inc)} kg.`);
      if (r < low) return deload(low, `AMRAP de ${r} reps (< ${low}): baja un ${deloadPct} %.`);
      return same(low, `AMRAP de ${r} reps, dentro del rango: repite el peso y busca más reps.`);
    }
  }
}
