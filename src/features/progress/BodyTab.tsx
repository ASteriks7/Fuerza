import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, Columns2, ImagePlus, Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../../db/schema';
import type { BodyLog, PhotoPose, ProgressPhoto } from '../../db/types';
import { addPhoto, deleteBodyLog, deletePhoto, saveBodyLog } from '../../db/body';
import { DAY_MS, startOfDay } from '../../domain/analytics';
import { latestMeasure, MEASURE_KEYS, MEASURE_LABELS, sortLogs, weightTrend } from '../../domain/body';
import { fmtNum } from '../../lib/format';
import { NumInput } from '../../components/ui/NumInput';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const C = { accent: '#c6f432', line: '#2e2e36', muted: '#9b9ba6', surface: '#16161a', fg: '#f5f5f6' };
const shortDate = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });

const POSES: { id: PhotoPose; label: string }[] = [
  { id: 'front', label: 'Frente' },
  { id: 'side', label: 'Perfil' },
  { id: 'back', label: 'Espalda' },
  { id: 'other', label: 'Otra' },
];

/** yyyy-mm-dd local ↔ medianoche local. */
const toInput = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fromInput = (v: string) => {
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

export function BodyTab() {
  const logs = useLiveQuery(() => db.bodyLogs.toArray(), []);
  const [day, setDay] = useState(() => startOfDay(Date.now()));
  if (!logs) return null;
  const current = logs.find((l) => l.date === day);

  return (
    <>
      <section className="card flex items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Registro del día</h2>
          <p className="text-xs text-muted">Un registro por día: puedes completar peso y medidas por separado.</p>
        </div>
        <input
          type="date"
          value={toInput(day)}
          max={toInput(Date.now())}
          onChange={(e) => e.target.value && setDay(fromInput(e.target.value))}
          className="h-11 shrink-0 rounded-lg bg-surface-2 px-2 text-sm font-semibold"
          aria-label="Fecha del registro"
        />
      </section>
      <WeightCard logs={logs} day={day} current={current} />
      <MeasuresCard logs={logs} day={day} current={current} />
      <PhotosCard />
      <LogHistory logs={logs} onPick={setDay} />
    </>
  );
}

/* ---------- Peso ---------- */

function WeightCard({ logs, day, current }: { logs: BodyLog[]; day: number; current?: BodyLog }) {
  const trend = useMemo(() => weightTrend(logs), [logs]);
  const last = trend.at(-1);
  const monthAgo = [...trend].reverse().find((p) => p.date <= (last?.date ?? 0) - 28 * DAY_MS);
  const change = last && monthAgo ? Math.round((last.avg - monthAgo.avg) * 10) / 10 : undefined;
  const isToday = day === startOfDay(Date.now());

  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Peso corporal</h2>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div>
          <p className="text-4xl font-black tabular-nums">
            {last ? fmtNum(last.avg) : '—'}
            <span className="ml-1 text-base font-bold text-muted">kg</span>
          </p>
          <p className="text-xs text-muted">
            {last ? 'media de 7 días' : 'Aún sin registros'}
            {change != null && ` · ${change >= 0 ? '+' : ''}${fmtNum(change)} kg en 4 semanas`}
          </p>
        </div>
        <div className="grid w-40 shrink-0 grid-cols-2 gap-2">
          <label className="text-center text-[11px] font-semibold text-muted">
            {isToday ? 'Hoy' : shortDate.format(day)} (kg)
            <NumInput
              value={current?.weight}
              className="text-fg"
              onCommit={(v) => void saveBodyLog(day, { weight: v })}
              placeholder={last ? fmtNum(last.weight) : 'kg'}
              ariaLabel="Peso corporal en kg"
            />
          </label>
          <label className="text-center text-[11px] font-semibold text-muted">
            % grasa
            <NumInput
              value={current?.bodyFat}
              className="text-fg"
              onCommit={(v) => void saveBodyLog(day, { bodyFat: v })}
              placeholder="—"
              ariaLabel="Porcentaje de grasa corporal"
            />
          </label>
        </div>
      </div>
      {trend.length >= 2 && (
        <div className="mt-3 h-44" role="img" aria-label="Evolución del peso corporal">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={C.line} vertical={false} />
              <XAxis
                dataKey="date"
                type="number"
                scale="time"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(v: number) => shortDate.format(v)}
                tick={{ fill: C.muted, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
                tick={{ fill: C.muted, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={36}
                allowDecimals={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as (typeof trend)[number] | undefined;
                  if (!active || !p) return null;
                  return (
                    <div className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm shadow-lg">
                      <div className="text-xs text-muted">{longDate.format(p.date)}</div>
                      <b className="tabular-nums">{fmtNum(p.weight)} kg</b>
                      <div className="text-xs text-muted">media 7 días: {fmtNum(p.avg)} kg</div>
                    </div>
                  );
                }}
              />
              <Line dataKey="weight" stroke={C.muted} strokeWidth={0} dot={{ r: 2.5, fill: C.muted }} isAnimationActive={false} />
              <Line dataKey="avg" stroke={C.accent} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

/* ---------- Medidas ---------- */

function MeasuresCard({ logs, day, current }: { logs: BodyLog[]; day: number; current?: BodyLog }) {
  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Medidas (cm)</h2>
      <p className="text-xs text-muted">Mide siempre en el mismo punto y a la misma hora. El gris es tu último valor.</p>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
        {MEASURE_KEYS.map((k) => {
          const last = latestMeasure(logs, k);
          return (
            <label key={k} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{MEASURE_LABELS[k]}</span>
                {last?.delta != null && last.delta !== 0 && (
                  <span className={`block text-[11px] tabular-nums ${last.delta < 0 ? 'text-sky-300' : 'text-accent'}`}>
                    {last.delta > 0 ? '+' : ''}
                    {fmtNum(last.delta)} cm
                  </span>
                )}
              </span>
              <NumInput
                className="!w-20"
                value={current?.measures?.[k]}
                onCommit={(v) => void saveBodyLog(day, { measures: { ...(current?.measures ?? {}), [k]: v } })}
                placeholder={last ? fmtNum(last.value) : '—'}
                ariaLabel={`${MEASURE_LABELS[k]} en cm`}
              />
            </label>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Fotos ---------- */

function PhotosCard() {
  const photos = useLiveQuery(() => db.photos.orderBy('date').reverse().toArray(), []);
  const [pose, setPose] = useState<PhotoPose>('front');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<ProgressPhoto | null>(null);
  const [compare, setCompare] = useState<number[] | null>(null);
  const [confirm, setConfirm] = useState<ProgressPhoto | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      await addPhoto(file, pose, file.lastModified && file.lastModified < Date.now() ? file.lastModified : Date.now());
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const list = photos ?? [];
  const picking = compare != null;
  const pair = picking && compare.length === 2 ? compare.map((id) => list.find((p) => p.id === id)!).sort((a, b) => a.date - b.date) : null;

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Fotos de progreso</h2>
        {list.length >= 2 && (
          <button
            onClick={() => setCompare(picking ? null : [])}
            className={`flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-semibold ${picking ? 'bg-accent text-accent-fg' : 'bg-surface-2'}`}
          >
            <Columns2 size={16} /> {picking ? 'Cancelar' : 'Comparar'}
          </button>
        )}
      </div>
      <p className="text-xs text-muted">
        {picking ? 'Elige dos fotos para verlas lado a lado.' : 'Se guardan solo en este teléfono (no se suben a la nube). Entran en la copia de seguridad manual.'}
      </p>

      {!picking && (
        <div className="mt-3 flex items-center gap-2">
          <div className="flex flex-1 gap-1 rounded-xl bg-surface-2 p-1">
            {POSES.map((p) => (
              <button
                key={p.id}
                onClick={() => setPose(p.id)}
                className={`h-9 flex-1 rounded-lg text-xs font-semibold ${pose === p.id ? 'bg-surface text-fg' : 'text-muted'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button onClick={() => input.current?.click()} disabled={busy} className="btn btn-primary h-11 shrink-0 px-3">
            {busy ? '…' : <ImagePlus size={20} />}
          </button>
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
      )}

      {list.length === 0 ? (
        <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted">
          <Camera size={18} /> Agrega tu primera foto para ver tu cambio con el tiempo.
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {list.map((p) => {
            const sel = compare?.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => {
                  if (!picking) return setView(p);
                  setCompare((c) => (c!.includes(p.id) ? c!.filter((x) => x !== p.id) : c!.length < 2 ? [...c!, p.id] : [c![1], p.id]));
                }}
                className={`relative overflow-hidden rounded-xl bg-surface-2 ${sel ? 'ring-2 ring-accent' : ''}`}
              >
                <img src={p.dataUrl} alt={`Foto ${POSES.find((x) => x.id === p.pose)?.label} del ${longDate.format(p.date)}`} className="aspect-[3/4] w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1 py-0.5 text-[11px] font-semibold">{shortDate.format(p.date)}</span>
              </button>
            );
          })}
        </div>
      )}

      <BottomSheet open={!!view} onClose={() => setView(null)} title={view ? longDate.format(view.date) : ''} full>
        {view && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 px-4">
            <img src={view.dataUrl} alt="" className="min-h-0 flex-1 rounded-xl object-contain" />
            <button onClick={() => setConfirm(view)} className="btn btn-danger">
              <Trash2 size={18} /> Eliminar foto
            </button>
          </div>
        )}
      </BottomSheet>

      <BottomSheet open={!!pair} onClose={() => setCompare([])} title="Antes y después" full>
        {pair && (
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 px-2">
            {pair.map((p) => (
              <figure key={p.id} className="flex min-h-0 flex-col">
                <img src={p.dataUrl} alt="" className="min-h-0 flex-1 rounded-xl object-contain" />
                <figcaption className="pt-1 text-center text-xs text-muted">{longDate.format(p.date)}</figcaption>
              </figure>
            ))}
            <p className="col-span-2 text-center text-sm text-muted">
              {Math.round((pair[1].date - pair[0].date) / DAY_MS)} días de diferencia
            </p>
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="¿Eliminar foto?"
        message="No se puede deshacer."
        confirmLabel="Eliminar"
        danger
        onConfirm={() => {
          if (confirm) void deletePhoto(confirm.id);
          setView(null);
        }}
      />
    </section>
  );
}

/* ---------- Historial ---------- */

function LogHistory({ logs, onPick }: { logs: BodyLog[]; onPick: (day: number) => void }) {
  const [confirm, setConfirm] = useState<BodyLog | null>(null);
  const [all, setAll] = useState(false);
  const sorted = sortLogs(logs).reverse();
  if (!sorted.length) return null;
  const shown = all ? sorted : sorted.slice(0, 8);
  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">Historial</h2>
      <ul className="mt-2 divide-y divide-line">
        {shown.map((l) => {
          const n = Object.keys(l.measures ?? {}).length;
          return (
            <li key={l.id} className="flex items-center gap-2 py-2">
              <button onClick={() => onPick(l.date)} className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold">{longDate.format(l.date)}</span>
                <span className="block truncate text-xs text-muted">
                  {[l.weight != null && `${fmtNum(l.weight)} kg`, l.bodyFat != null && `${fmtNum(l.bodyFat)} % grasa`, n > 0 && `${n} ${n === 1 ? 'medida' : 'medidas'}`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
              <button onClick={() => setConfirm(l)} className="grid size-10 place-items-center text-muted" aria-label="Eliminar registro">
                <Trash2 size={18} />
              </button>
            </li>
          );
        })}
      </ul>
      {sorted.length > 8 && (
        <button onClick={() => setAll(!all)} className="btn btn-ghost mt-1 w-full text-sm">
          {all ? 'Ver menos' : `Ver los ${sorted.length}`}
        </button>
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="¿Eliminar registro?"
        message={confirm ? `Se borrará el peso y las medidas del ${longDate.format(confirm.date)}.` : undefined}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => confirm && void deleteBodyLog(confirm.id)}
      />
    </section>
  );
}
