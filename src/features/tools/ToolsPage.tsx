import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Calculator, Disc3, Flame, Gauge, Medal, Percent, Repeat, Scale } from 'lucide-react';
import { db } from '../../db/schema';
import { saveSetting, useSettings } from '../../db/settings';
import { estimate1RM, roundE1RM, RPE_VALUES } from '../../domain/e1rm';
import { dots, dotsLevel, weightAt, wilks } from '../../domain/body';
import { calcPlates, groupPlates } from '../../domain/plates';
import { kgToLb, lbToKg, meetAttempts, oneRmFormulas, percentTable, rpeTable, warmupSets } from '../../domain/tools';
import { fmtNum } from '../../lib/format';
import { NumInput } from '../../components/ui/NumInput';
import { PlateCalculator } from '../plates/PlateCalculator';

type ToolId = 'onerm' | 'rpe' | 'warmup' | 'attempts' | 'dots' | 'units';
const TOOLS: { id: ToolId; label: string; icon: typeof Calculator }[] = [
  { id: 'onerm', label: '1RM', icon: Calculator },
  { id: 'rpe', label: 'RPE y %', icon: Gauge },
  { id: 'warmup', label: 'Calentamiento', icon: Flame },
  { id: 'attempts', label: 'Intentos', icon: Medal },
  { id: 'dots', label: 'DOTS', icon: Scale },
  { id: 'units', label: 'kg ↔ lb', icon: Repeat },
];
const KEY = 'fuerza.tool';

export function ToolsPage() {
  const navigate = useNavigate();
  const [tool, setTool] = useState<ToolId>(() => {
    try {
      const t = localStorage.getItem(KEY) as ToolId | null;
      return t && TOOLS.some((x) => x.id === t) ? t : 'onerm';
    } catch {
      return 'onerm';
    }
  });
  const [plates, setPlates] = useState(false);
  const pick = (t: ToolId) => {
    setTool(t);
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* sin almacenamiento */
    }
  };

  return (
    <div className="flex flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-2">
        <button onClick={() => navigate(-1)} className="-ml-2 grid size-11 place-items-center" aria-label="Volver">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-3xl font-black">Calculadoras</h1>
      </header>
      <div className="grid grid-cols-3 gap-2">
        {TOOLS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => pick(id)}
            className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs font-bold ${tool === id ? 'bg-accent text-accent-fg' : 'bg-surface'}`}
          >
            <Icon size={20} /> {label}
          </button>
        ))}
      </div>
      {tool === 'onerm' && <OneRm />}
      {tool === 'rpe' && <RpeTool />}
      {tool === 'warmup' && <WarmupTool />}
      {tool === 'attempts' && <Attempts />}
      {tool === 'dots' && <DotsTool />}
      {tool === 'units' && <Units />}
      <button onClick={() => setPlates(true)} className="btn btn-ghost">
        <Disc3 size={20} /> Calculadora de discos
      </button>
      <PlateCalculator open={plates} onClose={() => setPlates(false)} />
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-4">
      <div>
        <h2 className="text-sm font-semibold tracking-wider text-muted uppercase">{title}</h2>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-center text-[11px] font-semibold text-muted">
      {label}
      {children}
    </label>
  );
}

/* ---------- 1RM ---------- */

function OneRm() {
  const { loadIncrement } = useSettings();
  const [w, setW] = useState<number | undefined>(100);
  const [r, setR] = useState<number | undefined>(5);
  const [rpe, setRpe] = useState<number | undefined>();
  const e1 = estimate1RM(w, r, rpe);
  const formulas = w && r ? oneRmFormulas(w, r + (rpe != null ? 10 - rpe : 0)) : [];
  return (
    <Card title="1RM estimado" hint="La fórmula de la app (Epley ajustada por RPE) y otras clásicas para comparar.">
      <div className="grid grid-cols-3 gap-2">
        <Field label="Peso (kg)">
          <NumInput value={w} onCommit={setW} ariaLabel="Peso" className="text-fg" />
        </Field>
        <Field label="Reps">
          <NumInput value={r} onCommit={setR} integer ariaLabel="Repeticiones" className="text-fg" />
        </Field>
        <Field label="RPE">
          <select
            value={rpe ?? ''}
            onChange={(e) => setRpe(e.target.value ? Number(e.target.value) : undefined)}
            className="h-11 rounded-lg bg-surface-2 text-center text-lg font-semibold text-fg"
            aria-label="RPE"
          >
            <option value="">—</option>
            {RPE_VALUES.map((v) => (
              <option key={v} value={v}>
                {fmtNum(v)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p className="text-center text-5xl font-black tabular-nums">
        {e1 ? fmtNum(roundE1RM(e1)) : '—'}
        <span className="ml-1 text-xl text-muted">kg</span>
      </p>
      {formulas.length > 1 && (
        <div className="grid grid-cols-4 gap-1 text-center text-xs">
          {formulas.map((f) => (
            <div key={f.name} className="rounded-lg bg-surface-2 p-1.5">
              <div className="text-muted">{f.name}</div>
              <div className="font-bold tabular-nums">{fmtNum(roundE1RM(f.value))}</div>
            </div>
          ))}
        </div>
      )}
      {e1 > 0 && <PercentGrid oneRm={e1} increment={loadIncrement} />}
    </Card>
  );
}

function PercentGrid({ oneRm, increment }: { oneRm: number; increment: number }) {
  const rows = percentTable(oneRm, increment, 100, 50);
  return (
    <div className="grid grid-cols-4 gap-1 text-center text-sm">
      {rows.map((p) => (
        <div key={p.pct} className="rounded-lg bg-surface-2 py-1.5">
          <div className="text-[11px] text-muted">{p.pct} %</div>
          <div className="font-bold tabular-nums">{fmtNum(p.kg)}</div>
        </div>
      ))}
    </div>
  );
}

/* ---------- RPE ---------- */

const RPE_COLS = [10, 9, 8, 7, 6];

function RpeTool() {
  const { loadIncrement } = useSettings();
  const [e1, setE1] = useState<number | undefined>(200);
  const table = e1 ? rpeTable(e1, RPE_COLS, 10, loadIncrement) : [];
  return (
    <Card title="Tabla RPE" hint="Peso para cada combinación de reps y RPE a partir de tu e1RM (redondeado a tus discos).">
      <Field label="e1RM (kg)">
        <NumInput value={e1} onCommit={setE1} ariaLabel="e1RM" className="text-fg" />
      </Field>
      {table.length > 0 && (
        <table className="w-full text-center text-sm tabular-nums">
          <thead>
            <tr className="text-[11px] text-muted">
              <th className="py-1 text-left">Reps</th>
              {RPE_COLS.map((r) => (
                <th key={r}>@{r}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.reps} className="border-t border-line">
                <td className="py-1.5 text-left font-semibold">{row.reps}</td>
                {row.weights.map((w, i) => (
                  <td key={i}>{fmtNum(w)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

/* ---------- Calentamiento ---------- */

function WarmupTool() {
  const { loadIncrement, availablePlates } = useSettings();
  const [work, setWork] = useState<number | undefined>(180);
  const [reps, setReps] = useState<number | undefined>(5);
  const [bar, setBar] = useState<number | undefined>(20);
  const sets = work && bar ? warmupSets(work, bar, loadIncrement, reps ?? 5) : [];
  return (
    <Card title="Series de aproximación" hint="Escalones hasta tu peso de trabajo, con los discos por lado.">
      <div className="grid grid-cols-3 gap-2">
        <Field label="Trabajo (kg)">
          <NumInput value={work} onCommit={setWork} ariaLabel="Peso de trabajo" className="text-fg" />
        </Field>
        <Field label="Reps">
          <NumInput value={reps} onCommit={setReps} integer ariaLabel="Reps de trabajo" className="text-fg" />
        </Field>
        <Field label="Barra (kg)">
          <NumInput value={bar} onCommit={setBar} ariaLabel="Peso de la barra" className="text-fg" />
        </Field>
      </div>
      <ul className="divide-y divide-line">
        {sets.map((s, i) => {
          const pl = groupPlates(calcPlates(s.weight, bar!, availablePlates).perSide);
          return (
            <li key={i} className="flex items-center gap-3 py-2">
              <span className="w-24 font-bold tabular-nums">
                {fmtNum(s.weight)} × {s.reps}
              </span>
              <span className="w-10 text-xs text-muted">{s.pct} %</span>
              <span className="min-w-0 flex-1 truncate text-right text-xs text-muted tabular-nums">
                {pl.length ? pl.map((p) => `${p.count > 1 ? `${p.count}×` : ''}${fmtNum(p.plate)}`).join(' + ') : 'barra'}
              </span>
            </li>
          );
        })}
        {work && reps ? (
          <li className="flex items-center gap-3 py-2 text-accent">
            <span className="w-24 font-black tabular-nums">
              {fmtNum(work)} × {reps}
            </span>
            <span className="text-xs">serie de trabajo</span>
          </li>
        ) : null}
      </ul>
    </Card>
  );
}

/* ---------- Intentos ---------- */

function Attempts() {
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const sets = useLiveQuery(() => db.sets.where('completedAt').above(Date.now() - 120 * 86_400_000).toArray(), []);
  const best = useMemo(() => {
    const out: Record<string, number> = {};
    for (const slot of ['S', 'B', 'D'] as const) {
      const ex = exercises?.find((e) => e.sbdSlot === slot && !e.archived);
      const e1 = Math.max(0, ...(sets ?? []).filter((s) => s.exerciseId === ex?.id && !s.unit).map((s) => s.e1rm ?? 0));
      if (e1) out[slot] = roundE1RM(e1);
    }
    return out;
  }, [exercises, sets]);
  const [manual, setManual] = useState<Record<string, number | undefined>>({});
  const lifts = [
    { slot: 'S', label: 'Sentadilla' },
    { slot: 'B', label: 'Banca' },
    { slot: 'D', label: 'Peso muerto' },
  ];
  return (
    <Card title="Intentos de competición" hint="Apertura ~91 %, segundo ~96 %, tercero ~100 % (o ~102 % si buscas récord). Base: tu mejor e1RM de los últimos 120 días.">
      {lifts.map(({ slot, label }) => {
        const max = manual[slot] ?? best[slot];
        const a = max ? meetAttempts(max) : undefined;
        return (
          <div key={slot} className="flex items-center gap-2">
            <div className="w-24">
              <div className="text-sm font-bold">{label}</div>
              <NumInput value={max} onCommit={(v) => setManual((m) => ({ ...m, [slot]: v }))} ariaLabel={`Máximo de ${label}`} className="h-9 text-base text-fg" />
            </div>
            <div className="grid flex-1 grid-cols-4 gap-1 text-center text-xs">
              {(['first', 'second', 'third', 'pr'] as const).map((k, i) => (
                <div key={k} className={`rounded-lg p-1.5 ${k === 'pr' ? 'bg-top/20' : 'bg-surface-2'}`}>
                  <div className="text-muted">{k === 'pr' ? 'Récord' : `${i + 1}.º`}</div>
                  <div className="font-bold tabular-nums">{a ? fmtNum(a[k]) : '—'}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </Card>
  );
}

/* ---------- DOTS ---------- */

function DotsTool() {
  const { sex } = useSettings();
  const logs = useLiveQuery(() => db.bodyLogs.toArray(), []);
  const [total, setTotal] = useState<number | undefined>(600);
  const [bw, setBw] = useState<number | undefined>();
  const body = bw ?? (logs ? weightAt(logs) : undefined);
  const s = sex ?? 'm';
  return (
    <Card title="DOTS y Wilks" hint="Comparan totales entre distintos pesos corporales.">
      <div className="grid grid-cols-2 gap-2">
        <Field label="Total (kg)">
          <NumInput value={total} onCommit={setTotal} ariaLabel="Total" className="text-fg" />
        </Field>
        <Field label="Peso corporal (kg)">
          <NumInput value={body} onCommit={setBw} ariaLabel="Peso corporal" className="text-fg" />
        </Field>
      </div>
      <div className="flex gap-1 rounded-xl bg-surface-2 p-1">
        {(
          [
            ['m', 'Hombre'],
            ['f', 'Mujer'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} onClick={() => void saveSetting('sex', k)} className={`h-9 flex-1 rounded-lg text-sm font-semibold ${s === k ? 'bg-surface text-fg' : 'text-muted'}`}>
            {label}
          </button>
        ))}
      </div>
      {total && body ? (
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="text-xs text-muted">DOTS</div>
            <div className="text-3xl font-black tabular-nums">{fmtNum(dots(total, body, s))}</div>
            <div className="text-xs text-muted">{dotsLevel(dots(total, body, s))}</div>
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <div className="text-xs text-muted">Wilks</div>
            <div className="text-3xl font-black tabular-nums">{fmtNum(wilks(total, body, s))}</div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/* ---------- Unidades ---------- */

function Units() {
  const [kg, setKg] = useState<number | undefined>(100);
  const lb = kg != null ? Math.round(kgToLb(kg) * 10) / 10 : undefined;
  return (
    <Card title="Kilos y libras">
      <div className="grid grid-cols-2 gap-2">
        <Field label="kg">
          <NumInput value={kg} onCommit={setKg} ariaLabel="Kilos" className="text-fg" />
        </Field>
        <Field label="lb">
          <NumInput value={lb} onCommit={(v) => setKg(v != null ? Math.round(lbToKg(v) * 100) / 100 : undefined)} ariaLabel="Libras" className="text-fg" />
        </Field>
      </div>
      <p className="flex items-center gap-2 text-xs text-muted">
        <Percent size={14} /> 1 kg = 2,2046 lb · discos de 45 lb ≈ 20,4 kg
      </p>
    </Card>
  );
}
