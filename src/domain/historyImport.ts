import type { Exercise, SetType } from '../db/types';
import { EXERCISE_NAMES_EN } from './exerciseNamesEn';
import { matchExercise, normalizeName, parseSetType, splitDelimited } from './routineImport';

// Importar historial de entrenamientos desde otras apps (CSV): Strong, Hevy, FitNotes,
// la exportación CSV de Fuerza y tablas genéricas con fecha, ejercicio, peso y reps.

export type HistoryFormat = 'strong' | 'hevy' | 'fitnotes' | 'fuerza' | 'generic';

export const FORMAT_LABELS: Record<HistoryFormat, string> = {
  strong: 'Strong',
  hevy: 'Hevy',
  fitnotes: 'FitNotes',
  fuerza: 'Fuerza (CSV)',
  generic: 'Tabla genérica',
};

export interface ImportedSet {
  exercise: string;
  type: SetType;
  weight?: number;
  reps?: number;
  /** Segundos o metros si la serie es por tiempo o distancia. */
  unit?: 's' | 'm';
  rpe?: number;
  notes?: string;
}

export interface ImportedWorkout {
  startedAt: number;
  endedAt?: number;
  name?: string;
  /** Series en orden de aparición. */
  sets: ImportedSet[];
}

export interface HistoryParse {
  format: HistoryFormat;
  workouts: ImportedWorkout[];
  /** Filas que no se pudieron leer (sin fecha, ejercicio o datos). */
  skipped: number;
}

const LB = 0.45359237;

/** Encabezados normalizados → índice de columna. */
function header(row: string[]) {
  const cols = row.map((c) => c.trim().toLowerCase().replace(/^﻿/, ''));
  const pick = (...names: string[]) => {
    for (const n of names) {
      const i = cols.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  return { cols, pick };
}

export function detectHistoryFormat(cols: string[]): HistoryFormat | undefined {
  const has = (c: string) => cols.includes(c);
  if (has('exercise_title') && has('start_time')) return 'hevy';
  if (has('exercise name') && (has('set order') || has('workout name'))) return 'strong';
  if (has('ejercicio') && has('fecha') && (has('peso (kg)') || has('reps'))) return 'fuerza';
  if (has('exercise') && has('category') && (has('weight (kg)') || has('weight (kgs)') || has('weight (lbs)') || has('weight'))) return 'fitnotes';
  const date = cols.some((c) => ['date', 'fecha', 'day', 'día', 'dia', 'start_time'].includes(c));
  const ex = cols.some((c) => ['exercise', 'ejercicio', 'exercise name', 'movement'].includes(c));
  const reps = cols.some((c) => ['reps', 'repeticiones', 'repetitions'].includes(c));
  return date && ex && reps ? 'generic' : undefined;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  ene: 0, abr: 3, ago: 7, dic: 11, sept: 8,
};

/**
 * Fechas habituales en exportaciones: 2026-12-14 10:30(:00), 2026-12-14T10:30, 14/12/2026 10:30,
 * "14 Dec 2026, 10:30", "Dec 14, 2026, 10:30 AM". Devuelve hora local.
 */
export function parseDateTime(text: string): number | undefined {
  const t = text.trim();
  if (!t) return undefined;
  let m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime();
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)).getTime();
  const ampm = (h: number, p?: string) => (p ? (h % 12) + (/p/i.test(p) ? 12 : 0) : h);
  m = t.match(/^(\d{1,2})\s+([a-zA-Z]{3,4})\w*\.?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?)?/i);
  if (m && MONTHS[m[2].toLowerCase()] != null)
    return new Date(+m[3], MONTHS[m[2].toLowerCase()], +m[1], ampm(+(m[4] ?? 0), m[6]), +(m[5] ?? 0)).getTime();
  m = t.match(/^([a-zA-Z]{3,4})\w*\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?)?/i);
  if (m && MONTHS[m[1].toLowerCase()] != null)
    return new Date(+m[3], MONTHS[m[1].toLowerCase()], +m[2], ampm(+(m[4] ?? 0), m[6]), +(m[5] ?? 0)).getTime();
  const d = Date.parse(t);
  return Number.isFinite(d) ? d : undefined;
}

const num = (s: string | undefined) => {
  if (s == null) return undefined;
  const t = s.trim().replace(',', '.');
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

/** "1:30", "90", "00:01:30" → segundos. */
function seconds(s: string | undefined): number | undefined {
  if (!s?.trim()) return undefined;
  const parts = s.trim().split(':').map(Number);
  if (parts.some((p) => !Number.isFinite(p))) return undefined;
  return parts.reduce((t, p) => t * 60 + p, 0) || undefined;
}

/** Tipo de serie de Hevy/otras apps ("warmup", "dropset", "failure", "normal"). */
function setTypeOf(text: string | undefined): SetType {
  const t = (text ?? '').toLowerCase().trim();
  if (!t || t === 'normal' || t === 'working') return 'working';
  if (t === 'w' || t.includes('warm')) return 'warmup';
  if (t === 'd' || t.includes('drop')) return 'drop';
  if (t === 'f' || t.includes('fail')) return 'failure';
  return parseSetType(t);
}

/** Lee un CSV de otra app. `lbs: true` fuerza a interpretar una columna “weight” sin unidad como libras. */
export function parseHistoryCsv(text: string, opts: { lbs?: boolean } = {}): HistoryParse {
  const rows = splitDelimited(text);
  if (rows.length < 2) throw new Error('El archivo está vacío o no tiene encabezado.');
  const { cols, pick } = header(rows[0]);
  const format = detectHistoryFormat(cols);
  if (!format) throw new Error('No reconozco el formato. Debe tener columnas de fecha, ejercicio y repeticiones.');

  const c = {
    date: pick('start_time', 'date', 'fecha', 'day', 'día', 'dia'),
    end: pick('end_time'),
    name: pick('title', 'workout name', 'entrenamiento', 'workout', 'rutina'),
    exercise: pick('exercise_title', 'exercise name', 'exercise', 'ejercicio', 'movement'),
    type: pick('set_type', 'tipo', 'set type'),
    kg: pick('weight_kg', 'weight (kg)', 'weight (kgs)', 'peso (kg)', 'kg'),
    lb: pick('weight_lbs', 'weight_lb', 'weight (lbs)', 'weight (lb)', 'lbs'),
    plain: pick('weight', 'peso'),
    reps: pick('reps', 'repeticiones', 'repetitions'),
    secs: pick('duration_seconds', 'seconds', 'segundos', 'time (s)'),
    time: pick('time', 'tiempo'),
    km: pick('distance_km', 'distance (km)'),
    meters: pick('distance_meters', 'distance (m)', 'metros', 'distance'),
    distUnit: pick('distance unit'),
    rpe: pick('rpe'),
    notes: pick('notes', 'notas', 'exercise_notes', 'comment'),
    hour: pick('hora'),
  };

  const byKey = new Map<string, ImportedWorkout>();
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const cell = (i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');
    let startedAt = parseDateTime(cell(c.date) + (c.hour >= 0 && cell(c.hour) ? ` ${cell(c.hour)}` : ''));
    const exercise = cell(c.exercise);
    if (startedAt == null || !exercise) {
      skipped++;
      continue;
    }
    const name = cell(c.name) || undefined;
    // Sin hora (FitNotes): una sesión por día.
    const key = `${startedAt}|${name ?? ''}`;
    let w = byKey.get(key);
    if (!w) {
      const endedAt = c.end >= 0 ? parseDateTime(cell(c.end)) : undefined;
      w = { startedAt, ...(endedAt && endedAt > startedAt && { endedAt }), ...(name && { name }), sets: [] };
      byKey.set(key, w);
    }
    startedAt = w.startedAt;

    let weight = num(cell(c.kg));
    if (weight == null && c.lb >= 0 && num(cell(c.lb)) != null) weight = num(cell(c.lb))! * LB;
    if (weight == null && c.plain >= 0 && num(cell(c.plain)) != null) weight = num(cell(c.plain))! * (opts.lbs ? LB : 1);
    if (weight != null) weight = Math.round(weight * 100) / 100;

    let reps = num(cell(c.reps));
    let unit: ImportedSet['unit'];
    const secs = num(cell(c.secs)) ?? (c.time >= 0 && format !== 'hevy' ? seconds(cell(c.time)) : undefined);
    let meters = num(cell(c.meters));
    if (meters != null && c.distUnit >= 0) {
      const u = cell(c.distUnit).toLowerCase();
      if (u === 'km') meters *= 1000;
      else if (u === 'mi' || u.startsWith('mile')) meters *= 1609.34;
      else if (u === 'ft' || u.startsWith('feet')) meters *= 0.3048;
    }
    if (meters == null && num(cell(c.km)) != null) meters = num(cell(c.km))! * 1000;
    if ((reps == null || reps <= 0) && secs && secs > 0) {
      reps = Math.round(secs);
      unit = 's';
    } else if ((reps == null || reps <= 0) && meters && meters > 0) {
      reps = Math.round(meters);
      unit = 'm';
    }
    if (reps == null || reps <= 0) {
      skipped++;
      continue;
    }
    const rpeRaw = num(cell(c.rpe));
    const rpe = rpeRaw != null && rpeRaw >= 6 && rpeRaw <= 10 ? Math.round(rpeRaw * 2) / 2 : undefined;
    const notes = cell(c.notes) || undefined;
    w.sets.push({ exercise, type: setTypeOf(cell(c.type)), weight, reps: Math.round(reps), ...(unit && { unit }), ...(rpe != null && { rpe }), ...(notes && { notes }) });
  }

  const workouts = [...byKey.values()].filter((w) => w.sets.length).sort((a, b) => a.startedAt - b.startedAt);
  return { format, workouts, skipped };
}

/** Índice inverso de nombres en inglés del catálogo → nombre en español. */
const EN_INDEX = new Map(Object.entries(EXERCISE_NAMES_EN).map(([es, en]) => [normalizeName(en), es]));

/**
 * Busca el ejercicio de otra app en la biblioteca: exacto o alias, el nombre en inglés del catálogo,
 * y probando sin el equipo entre paréntesis (“Bench Press (Barbell)”) o con él delante.
 */
export function matchImported(raw: string, exercises: Exercise[]): { id: number; fuzzy: boolean } | undefined {
  const tries = [raw];
  const paren = raw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (paren) tries.push(`${paren[2]} ${paren[1]}`, paren[1]);
  for (const t of tries) {
    const es = EN_INDEX.get(normalizeName(t));
    const m = matchExercise(es ?? t, exercises);
    if (m && !m.fuzzy) return m;
  }
  for (const t of tries) {
    const m = matchExercise(t, exercises);
    if (m) return m;
  }
  return undefined;
}
