import { useMemo, useState } from 'react';
import type { Exercise, Muscle, WorkoutSet } from '../../db/types';
import { weeklyMuscleSets } from '../../domain/muscles';
import { MUSCLE_LABELS } from '../../lib/labels';
import { fmtNum } from '../../lib/format';

// Mapa corporal propio (figura geométrica simple, vista frontal y posterior) coloreado según las
// series semanales de cada músculo.

type Shape =
  | { k: 'e'; cx: number; cy: number; rx: number; ry: number; rot?: number }
  | { k: 'r'; x: number; y: number; w: number; h: number; r?: number }
  | { k: 'p'; d: string };

/** Formas de un lado (izquierda); se reflejan en x = 60 para el otro lado. */
const FRONT: Partial<Record<Muscle, Shape[]>> = {
  sideDelts: [{ k: 'e', cx: 28, cy: 56, rx: 7, ry: 10, rot: 15 }],
  frontDelts: [{ k: 'e', cx: 36, cy: 56, rx: 6, ry: 9 }],
  chest: [{ k: 'r', x: 41, y: 50, w: 18, h: 22, r: 7 }],
  biceps: [{ k: 'e', cx: 27, cy: 82, rx: 6, ry: 13, rot: 8 }],
  forearms: [{ k: 'e', cx: 22, cy: 112, rx: 5.5, ry: 15, rot: 10 }],
  abs: [{ k: 'r', x: 50, y: 76, w: 10, h: 44, r: 4 }],
  obliques: [{ k: 'r', x: 40, y: 78, w: 9, h: 36, r: 4 }],
  quads: [{ k: 'e', cx: 47, cy: 158, rx: 10, ry: 28 }],
  adductors: [{ k: 'e', cx: 56.5, cy: 146, rx: 3.5, ry: 16 }],
  calves: [{ k: 'e', cx: 47, cy: 216, rx: 6.5, ry: 19 }],
};
const BACK: Partial<Record<Muscle, Shape[]>> = {
  traps: [{ k: 'p', d: 'M60 36 L50 38 L36 48 L46 54 L60 70 Z' }],
  rearDelts: [{ k: 'e', cx: 30, cy: 56, rx: 7.5, ry: 9, rot: 15 }],
  upperBack: [{ k: 'r', x: 46, y: 55, w: 14, h: 20, r: 4 }],
  lats: [{ k: 'p', d: 'M38 62 L45 60 L58 78 L56 104 L44 98 Z' }],
  triceps: [{ k: 'e', cx: 27, cy: 82, rx: 6, ry: 13, rot: 8 }],
  forearms: [{ k: 'e', cx: 22, cy: 112, rx: 5.5, ry: 15, rot: 10 }],
  lowerBack: [{ k: 'r', x: 51, y: 98, w: 9, h: 22, r: 3 }],
  glutes: [{ k: 'e', cx: 50, cy: 132, rx: 10.5, ry: 12 }],
  hamstrings: [{ k: 'e', cx: 47, cy: 166, rx: 9, ry: 24 }],
  calves: [{ k: 'e', cx: 47, cy: 214, rx: 7.5, ry: 19 }],
};

/** Silueta de fondo (un lado). */
const SILHOUETTE: Shape[] = [
  { k: 'e', cx: 60, cy: 20, rx: 11, ry: 13 },
  { k: 'r', x: 54, y: 30, w: 6, h: 10 },
  { k: 'p', d: 'M60 38 L44 40 L28 46 L20 62 L18 96 L14 128 L22 130 L30 98 L36 72 L38 116 L36 124 L38 182 L40 236 L52 240 L56 182 L58 132 L60 130 Z' },
];

const LEVELS = [
  { max: 0, fill: 'var(--color-surface-2)', label: '0' },
  { max: 5, fill: '#3f4a1c', label: '1-5' },
  { max: 10, fill: '#6f8a1f', label: '6-10' },
  { max: 20, fill: '#c6f432', label: '11-20' },
  { max: Infinity, fill: '#f5a524', label: '+20' },
];
const levelOf = (v: number) => LEVELS.find((l) => v <= l.max)!;

function draw(s: Shape, mirror: boolean, props: React.SVGProps<SVGElement>) {
  const t = mirror ? 'translate(120 0) scale(-1 1)' : undefined;
  if (s.k === 'e')
    return (
      <ellipse
        cx={s.cx}
        cy={s.cy}
        rx={s.rx}
        ry={s.ry}
        transform={[t, s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : ''].filter(Boolean).join(' ') || undefined}
        {...(props as React.SVGProps<SVGEllipseElement>)}
      />
    );
  if (s.k === 'r') return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} transform={t} {...(props as React.SVGProps<SVGRectElement>)} />;
  return <path d={s.d} transform={t} {...(props as React.SVGProps<SVGPathElement>)} />;
}

function Figure({ map, values, title, selected, onPick }: {
  map: Partial<Record<Muscle, Shape[]>>;
  values: Map<Muscle, number>;
  title: string;
  selected: Muscle | null;
  onPick: (m: Muscle) => void;
}) {
  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 120 245" className="h-64 w-auto" role="img" aria-label={`Vista ${title.toLowerCase()}`}>
        {[false, true].map((mirror) => SILHOUETTE.map((s, i) => <g key={`${mirror}${i}`}>{draw(s, mirror, { fill: '#1c1c22' })}</g>))}
        {(Object.entries(map) as [Muscle, Shape[]][]).map(([m, shapes]) => {
          const v = values.get(m) ?? 0;
          const lvl = levelOf(v);
          return (
            <g
              key={m}
              onClick={() => onPick(m)}
              className="cursor-pointer"
              role="button"
              aria-label={`${MUSCLE_LABELS[m]}: ${fmtNum(v)} series`}
            >
              {[false, true].map((mirror) =>
                shapes.map((s, i) => (
                  <g key={`${mirror}${i}`}>
                    {draw(s, mirror, {
                      fill: lvl.fill,
                      stroke: selected === m ? '#f5f5f6' : '#0b0b0d',
                      strokeWidth: selected === m ? 1.6 : 0.8,
                    })}
                  </g>
                )),
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted">{title}</figcaption>
    </figure>
  );
}

const RANGES = [
  { id: 'week', label: 'Semana' },
  { id: 'avg4', label: 'Media 4 sem.' },
] as const;

export function BodyMapCard({ sets, exercises }: { sets: WorkoutSet[]; exercises: Exercise[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('week');
  const [sel, setSel] = useState<Muscle | null>(null);
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const values = useMemo(() => {
    const weeks = weeklyMuscleSets(sets, byId, 4);
    const out = new Map<Muscle, number>();
    if (range === 'week') for (const [m, v] of weeks.at(-1)!.sets) out.set(m, v);
    else
      for (const w of weeks)
        for (const [m, v] of w.sets) out.set(m, Math.round((((out.get(m) ?? 0) + v / weeks.length) * 2)) / 2);
    return out;
  }, [sets, byId, range]);

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Mapa muscular</h2>
        <div className="flex rounded-xl bg-surface-2 p-1">
          {RANGES.map((r) => (
            <button key={r.id} onClick={() => setRange(r.id)} className={`h-8 rounded-lg px-2 text-xs font-semibold ${range === r.id ? 'bg-surface text-fg' : 'text-muted'}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2">
        <Figure map={FRONT} values={values} title="Frente" selected={sel} onPick={setSel} />
        <Figure map={BACK} values={values} title="Espalda" selected={sel} onPick={setSel} />
      </div>
      <p className="mt-2 min-h-5 text-center text-sm">
        {sel ? (
          <>
            <b>{MUSCLE_LABELS[sel]}</b>: <span className="tabular-nums">{fmtNum(values.get(sel) ?? 0)}</span> series
            {range === 'avg4' ? ' por semana' : ' esta semana'}
          </>
        ) : (
          <span className="text-muted">Toca un músculo para ver sus series.</span>
        )}
      </p>
      <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-muted">
        {LEVELS.map((l) => (
          <span key={l.label} className="flex items-center gap-1">
            <span className="size-3 rounded-sm" style={{ background: l.fill }} /> {l.label}
          </span>
        ))}
      </div>
    </section>
  );
}
