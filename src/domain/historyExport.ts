import type { Exercise, Workout, WorkoutSet } from '../db/types';
import { SET_TYPES } from '../lib/labels';
import { roundE1RM } from './e1rm';
import { fmtMeasure, type PrHit, describePRs } from './records';

// Exportar el historial: CSV (una fila por serie) y notas Markdown (una por entrenamiento).

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const hhmm = (ts: number) => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const dec = (n: number | undefined) => (n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));

function csvCell(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const CSV_HEADERS = ['Fecha', 'Hora', 'Entrenamiento', 'Ejercicio', 'Serie', 'Tipo', 'Peso (kg)', 'Reps', 'Segundos', 'Metros', 'RPE', 'e1RM (kg)', 'Notas'];

/** Historial completo en CSV (punto y coma, coma decimal: se abre bien en Excel en español). */
export function historyCsv(workouts: Workout[], sets: WorkoutSet[], exercises: Map<number, Exercise>): string {
  const byWorkout = new Map<number, WorkoutSet[]>();
  for (const s of sets) if (s.completedAt != null) (byWorkout.get(s.workoutId) ?? byWorkout.set(s.workoutId, []).get(s.workoutId)!).push(s);
  const lines = [CSV_HEADERS.join(';')];
  for (const w of [...workouts].filter((x) => x.status === 'done').sort((a, b) => a.startedAt - b.startedAt)) {
    const ws = byWorkout.get(w.id) ?? [];
    for (const exId of w.exerciseOrder) {
      const list = ws.filter((s) => s.exerciseId === exId).sort((a, b) => a.order - b.order);
      list.forEach((s, i) => {
        const row = [
          isoDate(w.startedAt),
          hhmm(w.startedAt),
          w.name ?? 'Entrenamiento',
          exercises.get(exId)?.name ?? `#${exId}`,
          String(i + 1),
          SET_TYPES[s.type].label.split(' (')[0],
          dec(s.weight),
          s.unit ? '' : String(s.reps ?? ''),
          s.unit === 's' ? String(s.reps ?? '') : '',
          s.unit === 'm' ? String(s.reps ?? '') : '',
          dec(s.rpe),
          s.e1rm ? dec(roundE1RM(s.e1rm)) : '',
          i === 0 ? [exId === w.exerciseOrder[0] ? w.notes : undefined, w.exerciseNotes?.[exId]].filter(Boolean).join(' · ') : '',
        ];
        lines.push(row.map(csvCell).join(';'));
      });
    }
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

/** Nombre de archivo seguro: "2026-12-14 1030 SBD · Día 1.md". */
export function noteFileName(w: Workout): string {
  const name = (w.name ?? 'Entrenamiento').replace(/[\\/:*?"<>|#^[\]]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${isoDate(w.startedAt)} ${hhmm(w.startedAt).replace(':', '')} ${name}.md`;
}

const yamlStr = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const fmt = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 2 });

/**
 * Nota Markdown de un entrenamiento, con propiedades (frontmatter) para consultar en Obsidian
 * con Bases o Dataview: fecha, rutina, duración, volumen, series, kcal…
 */
export function workoutMarkdown(
  w: Workout,
  sets: WorkoutSet[],
  exercises: Map<number, Exercise>,
  extra: { records?: { exerciseId: number; hits: PrHit[] }[]; bodyweight?: number } = {},
): string {
  const done = sets.filter((s) => s.completedAt != null);
  const work = done.filter((s) => s.type !== 'warmup');
  const volume = Math.round(work.reduce((t, s) => t + (s.unit ? 0 : (s.weight ?? 0) * (s.reps ?? 0)), 0));
  const minutes = w.endedAt ? Math.round((w.endedAt - w.startedAt) / 60_000) : undefined;
  const [routine, day] = (w.name ?? '').split(' · ');
  const names = w.exerciseOrder.map((id) => exercises.get(id)?.name).filter(Boolean) as string[];

  const fm = [
    '---',
    `fecha: ${isoDate(w.startedAt)}`,
    `hora: "${hhmm(w.startedAt)}"`,
    ...(w.name ? [`entrenamiento: ${yamlStr(w.name)}`] : []),
    ...(routine && day ? [`rutina: ${yamlStr(routine)}`, `dia: ${yamlStr(day)}`] : []),
    ...(minutes != null ? [`duracion_min: ${minutes}`] : []),
    `series: ${work.length}`,
    `volumen_kg: ${volume}`,
    ...(extra.bodyweight ? [`peso_corporal_kg: ${extra.bodyweight}`] : []),
    ...(w.deload ? ['descarga: true'] : []),
    `ejercicios: [${names.map(yamlStr).join(', ')}]`,
    'tags: [entrenamiento, fuerza]',
    '---',
  ];

  const body: string[] = [`# ${w.name ?? 'Entrenamiento'}`, ''];
  const meta = [`📅 ${isoDate(w.startedAt)} ${hhmm(w.startedAt)}`];
  if (minutes != null) meta.push(`⏱ ${minutes} min`);
  meta.push(`🏋️ ${fmt(volume)} kg`, `${work.length} series`);
  body.push(meta.join(' · '), '');

  const records = extra.records?.filter((r) => r.hits.length) ?? [];
  if (records.length) {
    body.push('## 🏆 Récords', '');
    for (const r of records) body.push(`- **${exercises.get(r.exerciseId)?.name ?? ''}**: ${describePRs(r.hits).join(' · ')}`);
    body.push('');
  }

  for (const exId of w.exerciseOrder) {
    const list = done.filter((s) => s.exerciseId === exId).sort((a, b) => a.order - b.order);
    if (!list.length) continue;
    const ex = exercises.get(exId);
    const unit = list[0].unit;
    const group = w.supersets?.[exId];
    body.push(`## ${ex?.name ?? 'Ejercicio'}${group ? ` · superserie ${group}` : ''}`, '');
    const note = w.exerciseNotes?.[exId];
    if (note) body.push(`> ${note.replace(/\n/g, '\n> ')}`, '');
    const col = unit === 's' ? 'Tiempo' : unit === 'm' ? 'Distancia' : 'Reps';
    body.push(`| # | Tipo | Kg | ${col} | RPE |${unit ? '' : ' e1RM |'}`, `|---|---|---|---|---|${unit ? '' : '---|'}`);
    list.forEach((s, i) => {
      const amount = unit ? fmtMeasure(s.reps ?? 0, unit) : String(s.reps ?? '');
      const e1 = unit ? '' : ` ${s.e1rm ? fmt(roundE1RM(s.e1rm)) : ''} |`;
      body.push(`| ${i + 1} | ${SET_TYPES[s.type].label.split(' (')[0]} | ${s.weight != null ? fmt(s.weight) : ''} | ${amount} | ${s.rpe != null ? fmt(s.rpe) : ''} |${e1}`);
    });
    const best = list.reduce<WorkoutSet | undefined>((b, s) => (!b || (s.e1rm ?? 0) > (b.e1rm ?? 0) ? s : b), undefined);
    if (!unit && best?.e1rm) body.push('', `**Mejor e1RM:** ${fmt(roundE1RM(best.e1rm))} kg (${fmt(best.weight ?? 0)} × ${best.reps})`);
    body.push('');
  }
  if (w.notes) body.push('## Notas', '', w.notes, '');
  return [...fm, '', ...body].join('\n');
}
