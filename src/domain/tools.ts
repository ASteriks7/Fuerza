import { estimate1RM } from './e1rm';
import { roundToIncrement } from './load';
import { weightForRpe } from './progression';

// Calculadoras de fuerza (puras).

export const LB = 0.45359237;

/** e1RM según varias fórmulas clásicas (sin RPE), para comparar. */
export function oneRmFormulas(weight: number, reps: number): { name: string; value: number }[] {
  if (!(weight > 0) || !(reps > 0)) return [];
  if (reps === 1) return [{ name: 'Real', value: weight }];
  return [
    { name: 'Epley', value: weight * (1 + reps / 30) },
    { name: 'Brzycki', value: reps < 37 ? (weight * 36) / (37 - reps) : NaN },
    { name: 'Lombardi', value: weight * reps ** 0.1 },
    { name: "O'Conner", value: weight * (1 + reps / 40) },
  ].filter((f) => Number.isFinite(f.value));
}

/** Pesos para 1..maxReps repeticiones a un RPE dado (tabla tipo RTS). */
export function rpeTable(e1rm: number, rpes: number[], maxReps: number, increment: number): { reps: number; weights: number[] }[] {
  return Array.from({ length: maxReps }, (_, i) => ({
    reps: i + 1,
    weights: rpes.map((r) => weightForRpe(e1rm, i + 1, r, increment)),
  }));
}

/** % del 1RM en pasos de 5. */
export function percentTable(oneRm: number, increment: number, from = 100, to = 50): { pct: number; kg: number }[] {
  const out: { pct: number; kg: number }[] = [];
  for (let p = from; p >= to; p -= 5) out.push({ pct: p, kg: roundToIncrement((oneRm * p) / 100, increment) });
  return out;
}

export interface WarmupSet {
  weight: number;
  reps: number;
  pct: number;
}

/**
 * Series de calentamiento hasta un peso de trabajo: barra vacía y escalones de ~40, 60, 75 y 88 %,
 * con menos reps cuanto más pesado. Se omiten escalones que no superen la barra o se repitan.
 */
export function warmupSets(work: number, bar: number, increment: number, workReps = 5): WarmupSet[] {
  if (!(work > bar)) return [];
  const steps: [number, number][] = [
    [0, Math.max(5, Math.min(10, workReps * 2))],
    [0.4, 5],
    [0.6, 3],
    [0.75, 2],
    [0.88, 1],
  ];
  const out: WarmupSet[] = [];
  for (const [pct, reps] of steps) {
    const weight = pct === 0 ? bar : roundToIncrement(work * pct, increment);
    if (weight < bar || weight >= work) continue;
    if (out.some((s) => s.weight === weight)) continue;
    // Para pesos ligeros no hacen falta tantos escalones.
    if (pct >= 0.88 && work < 100) continue;
    out.push({ weight, reps, pct: Math.round((weight / work) * 100) });
  }
  return out;
}

/** Intentos de competición a partir del e1RM (o un máximo reciente): ~91 %, ~96 % y ~100-102 %. */
export function meetAttempts(max: number, increment = 2.5): { first: number; second: number; third: number; pr: number } {
  return {
    first: roundToIncrement(max * 0.91, increment),
    second: roundToIncrement(max * 0.96, increment),
    third: roundToIncrement(max * 1.0, increment),
    pr: roundToIncrement(max * 1.02, increment),
  };
}

export const kgToLb = (kg: number) => kg / LB;
export const lbToKg = (lb: number) => lb * LB;

export { estimate1RM };
