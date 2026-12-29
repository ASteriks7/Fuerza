import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Share2 } from 'lucide-react';
import type { Exercise, Workout, WorkoutSet } from '../../db/types';
import { activityHeatmap, heatLevel, monthRecap, type MonthRecap } from '../../domain/recap';
import { roundE1RM } from '../../domain/e1rm';
import { MUSCLE_LABELS } from '../../lib/labels';
import { fmtNum } from '../../lib/format';
import { shareImage } from '../../lib/share';

const HEAT = ['var(--color-surface-2)', '#4a0f18', '#7d1524', '#b31d31', '#e0283c'];
const monthName = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });
const monthShort = new Intl.DateTimeFormat('es', { month: 'short' });
const dayFmt = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const tons = (kg: number) => (kg >= 10_000 ? `${fmtNum(Math.round(kg / 100) / 10)} t` : `${fmtNum(kg)} kg`);

/* ---------- Mapa de actividad ---------- */

export function HeatmapCard({ sets }: { sets: WorkoutSet[] }) {
  const grid = useMemo(() => activityHeatmap(sets, 53), [sets]);
  const [sel, setSel] = useState<{ date: number; sets: number } | null>(null);
  const days = grid.flat().filter((d) => d && d.sets > 0).length;
  const scroller = useRef<HTMLDivElement>(null);
  // Empieza mostrando las semanas más recientes.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Actividad del año</h2>
        <span className="text-xs text-muted">{days} días entrenados</span>
      </div>
      <div ref={scroller} className="mt-3 overflow-x-auto [scrollbar-width:none]">
        <div className="flex gap-[2px]" role="img" aria-label={`Mapa de actividad: ${days} días entrenados en el último año`}>
          {grid.map((col, i) => {
            const first = col.find(Boolean);
            const showMonth = first && new Date(first.date).getDate() <= 7;
            return (
              <div key={i} className="relative flex w-[9px] flex-col gap-[2px] pt-3">
                {showMonth && (
                  <span className="absolute top-0 left-0 text-[9px] leading-3 whitespace-nowrap text-muted">{monthShort.format(first.date).replace('.', '')}</span>
                )}
                {col.map((d, j) =>
                  d ? (
                    <button
                      key={j}
                      onClick={() => setSel(d)}
                      className="size-[9px] rounded-[2px]"
                      style={{ background: HEAT[heatLevel(d.sets)] }}
                      aria-label={`${dayFmt.format(d.date)}: ${d.sets} series`}
                    />
                  ) : (
                    <span key={j} className="size-[9px]" />
                  ),
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 min-h-5 text-xs text-muted">
        {sel ? (
          <>
            <b className="text-fg first-letter:uppercase">{dayFmt.format(sel.date)}</b> · {sel.sets} series efectivas
          </>
        ) : (
          'Cada cuadro es un día; más intenso = más series.'
        )}
      </p>
    </section>
  );
}

/* ---------- Resumen del mes ---------- */

export function MonthRecapCard({ workouts, sets, exercises }: { workouts: Workout[]; sets: WorkoutSet[]; exercises: Exercise[] }) {
  const [ym, setYm] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const recap = useMemo(() => monthRecap(ym.y, ym.m, workouts, sets, exercises), [ym, workouts, sets, exercises]);
  const nameOf = (id: number) => exercises.find((e) => e.id === id)?.name ?? '';
  const shift = (d: number) =>
    setYm(({ y, m }) => {
      const x = new Date(y, m + d, 1);
      return { y: x.getFullYear(), m: x.getMonth() };
    });
  const isCurrent = ym.y === new Date().getFullYear() && ym.m === new Date().getMonth();
  const delta = (a: number, b?: number) => (b ? Math.round(((a - b) / b) * 100) : undefined);

  const stats: [string, string, number | undefined][] = [
    ['Entrenamientos', String(recap.workouts), delta(recap.workouts, recap.prev?.workouts)],
    ['Series', fmtNum(recap.sets), delta(recap.sets, recap.prev?.sets)],
    ['Volumen', tons(recap.tonnage), delta(recap.tonnage, recap.prev?.tonnage)],
    ['Tiempo', `${Math.floor(recap.minutes / 60)} h ${recap.minutes % 60} min`, undefined],
  ];

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <button onClick={() => shift(-1)} className="grid size-10 place-items-center rounded-xl bg-surface-2" aria-label="Mes anterior">
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <div className="text-xs font-semibold tracking-wider text-muted uppercase">Tu mes</div>
          <div className="font-bold first-letter:uppercase">{monthName.format(new Date(ym.y, ym.m, 1))}</div>
        </div>
        <button onClick={() => shift(1)} disabled={isCurrent} className="grid size-10 place-items-center rounded-xl bg-surface-2 disabled:opacity-30" aria-label="Mes siguiente">
          <ChevronRight size={20} />
        </button>
      </div>

      {recap.workouts === 0 ? (
        <p className="py-8 text-center text-sm text-muted">Sin entrenamientos este mes.</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {stats.map(([label, value, d]) => (
              <div key={label} className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">{label}</div>
                <div className="text-2xl font-black tabular-nums">{value}</div>
                {d != null && (
                  <div className={`text-[11px] font-semibold tabular-nums ${d >= 0 ? 'text-accent' : 'text-amber-400'}`}>
                    {d >= 0 ? '+' : ''}
                    {d} % vs. mes anterior
                  </div>
                )}
              </div>
            ))}
          </div>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {recap.records > 0 && (
              <li>
                🏆 <b>{recap.records}</b> {recap.records === 1 ? 'récord nuevo' : 'récords nuevos'}
              </li>
            )}
            {recap.topExercise && (
              <li>
                💪 Más trabajado: <b>{nameOf(recap.topExercise.id)}</b> ({recap.topExercise.sets} series)
              </li>
            )}
            {recap.topMuscle && (
              <li>
                🎯 Músculo con más volumen: <b>{MUSCLE_LABELS[recap.topMuscle.muscle]}</b> ({fmtNum(recap.topMuscle.sets)} series)
              </li>
            )}
            {recap.bestLifts.map((b) => (
              <li key={b.id}>
                📈 Mejor e1RM en {nameOf(b.id)}: <b className="tabular-nums">{fmtNum(roundE1RM(b.e1rm))} kg</b>
              </li>
            ))}
            {recap.streakWeeks >= 2 && (
              <li>
                🔗 Racha de <b>{recap.streakWeeks}</b> semanas seguidas
              </li>
            )}
          </ul>
          <button onClick={() => void shareRecap(recap, nameOf)} className="btn btn-ghost mt-3 w-full">
            <Share2 size={18} /> Compartir como imagen
          </button>
        </>
      )}
    </section>
  );
}

/** Dibuja el resumen en una imagen 1080×1350 y la comparte. */
async function shareRecap(r: MonthRecap, nameOf: (id: number) => string) {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const font = (w: number, px: number) => `${w} ${px}px Inter, system-ui, sans-serif`;
  const gothic = (px: number) => `900 ${px}px Cinzel, "Times New Roman", serif`;
  await document.fonts?.load(gothic(92)).catch(() => undefined);
  g.fillStyle = '#070607';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, -120, 40, W / 2, -120, 900);
  glow.addColorStop(0, 'rgba(224,40,60,0.35)');
  glow.addColorStop(1, 'rgba(224,40,60,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e0283c';
  g.fillRect(0, 0, W, 16);

  const month = monthName.format(new Date(r.year, r.month, 1));
  g.fillStyle = '#a2969a';
  g.font = font(700, 40);
  g.fillText('MI MES EN FUERZA', 80, 140);
  g.fillStyle = '#eee8e4';
  g.font = gothic(84);
  g.fillText(month.charAt(0).toUpperCase() + month.slice(1), 80, 245);

  const boxes: [string, string][] = [
    ['Entrenamientos', String(r.workouts)],
    ['Series', fmtNum(r.sets)],
    ['Volumen', tons(r.tonnage)],
    ['Tiempo', `${Math.floor(r.minutes / 60)} h ${r.minutes % 60} m`],
  ];
  boxes.forEach(([label, value], i) => {
    const x = 80 + (i % 2) * 470;
    const y = 320 + Math.floor(i / 2) * 250;
    g.fillStyle = '#151113';
    g.beginPath();
    g.roundRect(x, y, 450, 220, 32);
    g.fill();
    g.fillStyle = '#a2969a';
    g.font = font(600, 36);
    g.fillText(label, x + 36, y + 70);
    g.fillStyle = '#eee8e4';
    g.font = font(900, 84);
    g.fillText(value, x + 36, y + 170);
  });

  const lines: string[] = [];
  if (r.records) lines.push(`🏆 ${r.records} ${r.records === 1 ? 'récord nuevo' : 'récords nuevos'}`);
  for (const b of r.bestLifts) lines.push(`📈 ${nameOf(b.id)}: ${fmtNum(roundE1RM(b.e1rm))} kg e1RM`);
  if (r.topMuscle) lines.push(`🎯 ${MUSCLE_LABELS[r.topMuscle.muscle]}: ${fmtNum(r.topMuscle.sets)} series`);
  if (r.streakWeeks >= 2) lines.push(`🔗 ${r.streakWeeks} semanas seguidas`);
  g.fillStyle = '#eee8e4';
  g.font = font(600, 46);
  lines.slice(0, 5).forEach((t, i) => g.fillText(t, 80, 900 + i * 70));

  g.fillStyle = '#e0283c';
  g.font = gothic(48);
  g.fillText('FUERZA', 80, H - 80);
  await shareImage(`fuerza-${r.year}-${String(r.month + 1).padStart(2, '0')}.png`, c.toDataURL('image/png'), `Mi mes en Fuerza · ${month}`);
}
